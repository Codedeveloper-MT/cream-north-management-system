import { createServerSupabaseClient } from "@/lib/supabase/server";

type CheckoutOrder = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  subtotal: number;
  delivery_fee: number | null;
  total_amount: number | null;
  customer_order_items: {
    item_name: string;
    quantity: number;
    unit_price: number;
  }[];
};

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function toCents(amount: number): number | null {
  const cents = Math.round(amount * 100);
  return Number.isFinite(amount) && Number.isSafeInteger(cents) ? cents : null;
}

export async function POST(request: Request) {
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_YOCO_CHECKOUT !== "true"
  ) {
    return jsonError("Yoco checkout is disabled. Enable it when live payments are ready.", 503);
  }

  const appUrlValue = process.env.NEXT_PUBLIC_APP_URL;
  const yocoSecretKey = process.env.YOCO_SECRET_KEY;
  if (
    !appUrlValue ||
    !yocoSecretKey ||
    !/^sk_(test|live)_/.test(yocoSecretKey) ||
    /your_secret_key|placeholder|replace_me/i.test(yocoSecretKey)
  ) {
    console.error("Yoco checkout is missing server configuration.");
    return jsonError(
      "Secure checkout needs a Yoco Checkout API secret key starting with sk_test_ or sk_live_. Please contact the store.",
      500,
    );
  }

  let appUrl: URL;
  try {
    appUrl = new URL(appUrlValue);
  } catch {
    console.error("NEXT_PUBLIC_APP_URL must be an absolute URL.");
    return jsonError("Secure checkout is not configured. Please contact the store.", 500);
  }

  const origin = request.headers.get("origin");
  let requestOrigin: string;
  let requestUrl: URL;
  try {
    requestOrigin = origin ? new URL(origin).origin : "";
    requestUrl = new URL(request.url);
  } catch {
    return jsonError("This checkout request is not allowed.", 403);
  }

  const isLocalhost = (hostname: string) =>
    hostname === "localhost" || hostname === "127.0.0.1";
  const requestOriginIsSecure =
    requestUrl.protocol === "https:" || isLocalhost(requestUrl.hostname);
  const originMatchesApp = requestOrigin === appUrl.origin;
  const originMatchesRequest =
    requestOriginIsSecure && requestOrigin === requestUrl.origin;

  if (
    (appUrl.protocol !== "https:" && !isLocalhost(appUrl.hostname)) ||
    !requestOrigin ||
    (!originMatchesApp && !originMatchesRequest)
  ) {
    return jsonError("This checkout request is not allowed.", 403);
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return jsonError("The checkout request is invalid.", 400);
  }

  if (
    !requestBody ||
    typeof requestBody !== "object" ||
    !("orderNumber" in requestBody) ||
    typeof requestBody.orderNumber !== "string" ||
    !/^CN\d{9}$/.test(requestBody.orderNumber) ||
    !("attemptId" in requestBody) ||
    typeof requestBody.attemptId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      requestBody.attemptId,
    )
  ) {
    return jsonError("A valid order number is required.", 400);
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return jsonError("Sign in before starting payment.", 401);
  }

  const { data, error: orderError } = await supabase
    .from("customer_orders")
    .select(
      "id,order_number,status,payment_status,subtotal,delivery_fee,total_amount,customer_order_items(item_name,quantity,unit_price)",
    )
    .eq("order_number", requestBody.orderNumber)
    .single();

  if (orderError || !data) {
    if (orderError?.code !== "PGRST116") {
      console.error("Unable to load an order for Yoco checkout.");
    }
    return jsonError("We couldn't find that order. Check your order history and try again.", 404);
  }

  const order = data as CheckoutOrder;
  if (order.status === "cancelled" || order.payment_status === "paid") {
    return jsonError("This order is no longer available for payment.", 409);
  }

  const total = Number(order.total_amount);
  const amount = toCents(total);
  if (amount === null || amount < 200) {
    return jsonError("This order total cannot be paid through Yoco checkout.", 400);
  }

  if (!Array.isArray(order.customer_order_items) || order.customer_order_items.length === 0) {
    return jsonError("This order has no items to pay for.", 409);
  }

  const lineItems: {
    displayName: string;
    quantity: number;
    pricingDetails: { price: number };
  }[] = [];
  for (const item of order.customer_order_items) {
    const price = toCents(Number(item.unit_price));
    if (price === null) {
      return jsonError("This order contains an invalid item price.", 409);
    }
    lineItems.push({
      displayName: item.item_name,
      quantity: item.quantity,
      pricingDetails: { price },
    });
  }
  if (order.delivery_fee !== null && Number(order.delivery_fee) > 0) {
    const deliveryFee = toCents(Number(order.delivery_fee));
    if (deliveryFee === null) {
      return jsonError("This order contains an invalid delivery fee.", 409);
    }
    lineItems.push({
      displayName: "Delivery",
      quantity: 1,
      pricingDetails: { price: deliveryFee },
    });
  }

  const returnUrl = new URL("/order", appUrl);
  returnUrl.searchParams.set("order", order.order_number);
  const successUrl = new URL(returnUrl);
  successUrl.searchParams.set("checkout", "returned");
  const cancelUrl = new URL(returnUrl);
  cancelUrl.searchParams.set("checkout", "cancelled");
  const failureUrl = new URL(returnUrl);
  failureUrl.searchParams.set("checkout", "failed");

  let yocoResponse: Response;
  try {
    yocoResponse = await fetch("https://payments.yoco.com/api/checkouts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${yocoSecretKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": requestBody.attemptId,
      },
      body: JSON.stringify({
        amount,
        currency: "ZAR",
        successUrl: successUrl.toString(),
        cancelUrl: cancelUrl.toString(),
        failureUrl: failureUrl.toString(),
        externalId: order.order_number,
        clientReferenceId: order.order_number,
        metadata: { orderNumber: order.order_number },
        lineItems,
      }),
      cache: "no-store",
    });
  } catch (cause) {
    const reason =
      cause instanceof Error ? `${cause.name}: ${cause.message}` : "Unknown fetch error";
    console.error("Unable to reach the Yoco Checkout API.", reason);
    return jsonError(
      "Couldn't connect to Yoco securely. Please try again shortly.",
      502,
    );
  }

  let yocoResult: unknown;
  try {
    yocoResult = await yocoResponse.json();
  } catch {
    console.error("Yoco returned a non-JSON checkout response.", {
      status: yocoResponse.status,
      contentType: yocoResponse.headers.get("content-type"),
    });
    return jsonError("Yoco returned an unexpected response. Please try again shortly.", 502);
  }

  if (!yocoResponse.ok || !yocoResult || typeof yocoResult !== "object") {
    console.error("Yoco rejected checkout creation.", yocoResponse.status);
    if (yocoResponse.status === 401 || yocoResponse.status === 403) {
      return jsonError(
        "Yoco rejected the server credentials. Check that a valid Checkout API secret key is configured.",
        502,
      );
    }
    return jsonError("Yoco couldn't start secure checkout. Please try again.", 502);
  }

  const checkout = yocoResult as { id?: unknown; redirectUrl?: unknown };
  if (typeof checkout.id !== "string" || typeof checkout.redirectUrl !== "string") {
    console.error("Yoco returned an incomplete checkout response.");
    return jsonError("Yoco couldn't start secure checkout. Please try again.", 502);
  }

  let redirectUrl: URL;
  try {
    redirectUrl = new URL(checkout.redirectUrl);
  } catch {
    console.error("Yoco returned an invalid redirect URL.");
    return jsonError("Yoco couldn't start secure checkout. Please try again.", 502);
  }

  if (
    redirectUrl.protocol !== "https:" ||
    !(redirectUrl.hostname === "yoco.com" || redirectUrl.hostname.endsWith(".yoco.com"))
  ) {
    console.error("Yoco returned an untrusted redirect URL.");
    return jsonError("Yoco couldn't start secure checkout. Please try again.", 502);
  }

  const { error: saveCheckoutError } = await supabase.rpc("record_yoco_checkout", {
    p_order_number: order.order_number,
    p_checkout_id: checkout.id,
    p_amount: amount,
  });
  if (saveCheckoutError) {
    console.error("Unable to associate the Yoco checkout with its order.");
    return jsonError("We couldn't save the secure checkout. Please try again.", 500);
  }

  return Response.json({ checkoutUrl: redirectUrl.toString() });
}

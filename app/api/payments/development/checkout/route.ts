import { randomUUID } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type CheckoutRequest = {
  orderNumber: string;
  amountCents: number;
};

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function isCheckoutRequest(value: unknown): value is CheckoutRequest {
  return (
    typeof value === "object" &&
    value !== null &&
    "orderNumber" in value &&
    typeof value.orderNumber === "string" &&
    /^CN\d{9}$/.test(value.orderNumber) &&
    "amountCents" in value &&
    typeof value.amountCents === "number" &&
    Number.isSafeInteger(value.amountCents) &&
    value.amountCents > 0
  );
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return jsonError("Development payments are not available.", 404);
  }

  const origin = request.headers.get("origin");
  try {
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return jsonError("This checkout request is not allowed.", 403);
    }
  } catch {
    return jsonError("This checkout request is not allowed.", 403);
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return jsonError("The checkout request is invalid.", 400);
  }
  if (!isCheckoutRequest(requestBody)) {
    return jsonError("A valid order number and amount are required.", 400);
  }

  const supabase = await createServerSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return jsonError("Sign in before simulating payment.", 401);
  }

  const { data: order, error: orderError } = await supabase
    .from("customer_orders")
    .select("id,customer_id,order_number,status,payment_status,total_amount")
    .eq("order_number", requestBody.orderNumber)
    .eq("customer_id", authData.user.id)
    .maybeSingle();

  if (orderError) {
    console.error("Unable to load an order for development checkout.");
    return jsonError("Unable to load this order. Please try again.", 500);
  }
  if (!order) {
    return jsonError("We couldn't find that order in your account.", 404);
  }
  if (order.status === "cancelled") {
    return jsonError("Cancelled orders cannot be paid.", 409);
  }

  const expectedCents = Math.round(Number(order.total_amount) * 100);
  if (
    !Number.isSafeInteger(expectedCents) ||
    expectedCents <= 0 ||
    expectedCents !== requestBody.amountCents
  ) {
    return jsonError("The order total changed. Refresh your order and try again.", 409);
  }
  if (order.payment_status === "paid") {
    return Response.json({ alreadyPaid: true });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Development checkout requires the server-side Supabase service role key.");
    return jsonError(
      "Test checkout needs SUPABASE_SERVICE_ROLE_KEY configured in the local server environment.",
      500,
    );
  }

  const admin = createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: updatedOrder, error: updateError } = await admin
    .from("customer_orders")
    .update({ payment_status: "paid" })
    .eq("id", order.id)
    .eq("customer_id", authData.user.id)
    .eq("total_amount", order.total_amount)
    .eq("payment_status", order.payment_status)
    .neq("status", "cancelled")
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Unable to record a development payment.", {
      code: updateError.code,
      message: updateError.message,
      details: updateError.details,
      hint: updateError.hint,
    });
    return jsonError(
      `Test payment database update failed (${updateError.code}): ${updateError.message}`,
      500,
    );
  }
  if (!updatedOrder) {
    return jsonError("The order changed during checkout. Refresh and try again.", 409);
  }

  return Response.json({ transactionId: `DEMO-${randomUUID()}`, alreadyPaid: false });
}

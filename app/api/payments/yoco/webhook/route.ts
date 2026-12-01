import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

type YocoPaymentEvent = {
  type?: unknown;
  payload?: {
    amount?: unknown;
    currency?: unknown;
    status?: unknown;
    metadata?: { checkoutId?: unknown; orderNumber?: unknown };
  };
};

function verifyWebhookSignature(
  secret: string,
  webhookId: string,
  timestamp: string,
  rawBody: string,
  signatureHeader: string,
): boolean {
  if (!secret.startsWith("whsec_")) return false;

  const secretBytes = Buffer.from(secret.slice("whsec_".length), "base64");
  if (secretBytes.length === 0) return false;

  const expected = createHmac("sha256", secretBytes)
    .update(`${webhookId}.${timestamp}.${rawBody}`)
    .digest();

  return signatureHeader.split(/\s+/).some((entry) => {
    const [version, signature] = entry.split(",", 2);
    if (version !== "v1" || !signature) return false;

    const provided = Buffer.from(signature, "base64");
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  });
}

export async function POST(request: Request) {
  const webhookSecret = process.env.YOCO_WEBHOOK_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    console.error("Yoco webhook is missing server configuration.");
    return Response.json({ error: "Webhook is not configured." }, { status: 500 });
  }

  const webhookId = request.headers.get("webhook-id");
  const timestamp = request.headers.get("webhook-timestamp");
  const signature = request.headers.get("webhook-signature");
  if (!webhookId || !timestamp || !signature || !/^\d+$/.test(timestamp)) {
    return Response.json({ error: "Invalid webhook headers." }, { status: 400 });
  }

  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 180) {
    return Response.json({ error: "Webhook timestamp is outside the allowed window." }, { status: 400 });
  }

  const rawBody = await request.text();
  if (rawBody.length > 1024 * 1024) {
    return Response.json({ error: "Webhook payload is too large." }, { status: 413 });
  }

  if (!verifyWebhookSignature(webhookSecret, webhookId, timestamp, rawBody, signature)) {
    return Response.json({ error: "Webhook signature is invalid." }, { status: 401 });
  }

  let event: YocoPaymentEvent;
  try {
    event = JSON.parse(rawBody) as YocoPaymentEvent;
  } catch {
    return Response.json({ error: "Webhook payload is invalid." }, { status: 400 });
  }

  if (event.type !== "payment.succeeded" && event.type !== "payment.failed") {
    return new Response(null, { status: 204 });
  }

  const payload = event.payload;
  let checkoutId =
    typeof payload?.metadata?.checkoutId === "string"
      ? payload.metadata.checkoutId
      : null;
  const rawOrderNumber = payload?.metadata?.orderNumber;
  const orderNumber =
    typeof rawOrderNumber === "string" && /^CN\d{9}$/.test(rawOrderNumber)
      ? rawOrderNumber
      : null;
  if (
    !payload ||
    (!checkoutId && !orderNumber) ||
    typeof payload.amount !== "number" ||
    !Number.isSafeInteger(payload.amount) ||
    typeof payload.currency !== "string"
  ) {
    return Response.json({ error: "Webhook payment details are invalid." }, { status: 400 });
  }

  const supabase = createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (!checkoutId) {
    if (!orderNumber) {
      return Response.json({ error: "Webhook payment details are invalid." }, { status: 400 });
    }

    const { data: order, error: orderError } = await supabase
      .from("customer_orders")
      .select("yoco_checkout_id")
      .eq("order_number", orderNumber)
      .maybeSingle();

    if (orderError) {
      console.error("Unable to find the order for a Yoco payment event.");
      return Response.json({ error: "Payment event could not be matched." }, { status: 500 });
    }
    if (typeof order?.yoco_checkout_id !== "string" || !order.yoco_checkout_id) {
      return Response.json({ error: "Payment checkout was not found." }, { status: 404 });
    }

    checkoutId = order.yoco_checkout_id;
  }

  const { error } = await supabase.rpc("record_yoco_payment_result", {
    p_checkout_id: checkoutId,
    p_amount: payload.amount,
    p_currency: payload.currency,
    p_payment_status: event.type === "payment.succeeded" ? "paid" : "failed",
  });

  if (error) {
    console.error("Unable to record a verified Yoco payment event.");
    return Response.json({ error: "Payment event could not be recorded." }, { status: 500 });
  }

  return new Response(null, { status: 204 });
}

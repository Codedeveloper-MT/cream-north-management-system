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
    return jsonError("Sign in before submitting a test payment.", 401);
  }

  const { error } = await supabase.rpc("submit_customer_test_payment", {
    p_order_number: requestBody.orderNumber,
    p_amount_cents: requestBody.amountCents,
  });
  if (error) {
    console.error("Unable to submit a customer test payment request.", error.code);
    if (error.code === "42501") {
      return jsonError(error.message, 401);
    }
    if (error.code === "P0001") {
      return jsonError(error.message, 409);
    }
    return jsonError(
      "Unable to submit the test payment request. Please try again.",
      500,
    );
  }

  return Response.json({ submitted: true });
}

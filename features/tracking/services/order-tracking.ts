import { createClient } from "@/lib/supabase/client";
import {
  isCustomerOrderStatus,
  type CustomerOrderStatus,
} from "@/features/orders/services/customer-orders";

export type TrackedOrder = {
  orderNumber: string;
  status: CustomerOrderStatus;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function getTrackedOrder(
  orderNumber: string,
  phone: string,
): Promise<TrackedOrder | null> {
  const { data, error } = await createClient().rpc("get_customer_order_status", {
    p_order_number: orderNumber,
    p_phone: phone,
  });

  if (error) throw error;
  if (data === null) return null;
  if (
    !isRecord(data) ||
    typeof data.order_number !== "string" ||
    typeof data.status !== "string" ||
    !isCustomerOrderStatus(data.status)
  ) {
    throw new Error("Order tracking returned invalid status details.");
  }

  return {
    orderNumber: data.order_number,
    status: data.status,
  };
}

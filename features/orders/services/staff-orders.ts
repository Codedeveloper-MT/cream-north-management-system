import { createClient } from "@/lib/supabase/client";
import type { CustomerOrderStatus } from "@/features/orders/services/customer-orders";

export type StaffPaymentMethod = "card" | "cash";

export type StaffOrderLine = {
  id: string;
  quantity: number;
};

export type StaffOrderResult = {
  orderNumber: string;
  totalAmount: number;
  paymentMethod: StaffPaymentMethod;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function createStaffOrder(input: {
  items: StaffOrderLine[];
  customerName: string;
  customerPhone: string;
  paymentMethod: StaffPaymentMethod;
}): Promise<StaffOrderResult> {
  const { data, error } = await createClient().rpc("create_staff_customer_order", {
    p_items: input.items.map(({ id, quantity }) => ({ id, quantity })),
    p_customer_name: input.customerName.trim() || null,
    p_customer_phone: input.customerPhone.trim() || null,
    p_payment_method: input.paymentMethod,
  });

  if (error) throw error;
  const totalAmount = isRecord(data) ? Number(data.total_amount) : Number.NaN;
  if (
    !isRecord(data) ||
    typeof data.order_number !== "string" ||
    !/^CN\d{9}$/.test(data.order_number) ||
    !Number.isFinite(totalAmount) ||
    totalAmount < 0 ||
    data.payment_method !== input.paymentMethod
  ) {
    throw new Error("The order was saved but its confirmation details were not returned.");
  }

  return {
    orderNumber: data.order_number,
    totalAmount,
    paymentMethod: input.paymentMethod,
  };
}

export async function confirmStaffOrderPayment(orderId: string): Promise<void> {
  const { error } = await createClient().rpc("confirm_staff_order_payment", {
    p_order_id: orderId,
  });

  if (error) throw error;
}

export async function updateStaffCustomerOrderStatus(
  orderId: string,
  status: CustomerOrderStatus,
): Promise<void> {
  const { error } = await createClient().rpc("set_staff_customer_order_status", {
    p_order_id: orderId,
    p_status: status,
  });

  if (error) throw error;
}

export async function completeStaffManagedOrder(orderId: string): Promise<void> {
  const { error } = await createClient().rpc("complete_staff_managed_order", {
    p_order_id: orderId,
  });

  if (error) throw error;
}

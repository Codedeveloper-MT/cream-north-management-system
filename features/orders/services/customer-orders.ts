import { createClient } from "@/lib/supabase/client";

export type CustomerOrderStatus =
  | "pending"
  | "confirmed"
  | "ready"
  | "completed"
  | "cancelled";

export type CustomerOrderItem = {
  id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
};

export type CustomerOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  whatsapp: string | null;
  fulfillment_method: "delivery" | "collection";
  delivery_address: string | null;
  status: CustomerOrderStatus;
  payment_status: "unpaid" | "pending" | "paid" | "failed";
  payment_method: "online" | "card" | "cash" | "test";
  order_source: "customer" | "staff";
  subtotal: number;
  delivery_distance_km: number | null;
  delivery_fee: number | null;
  total_amount: number | null;
  created_at: string;
  customer_order_items: CustomerOrderItem[];
};

export function isCustomerOrderStatus(value: string): value is CustomerOrderStatus {
  return ["pending", "confirmed", "ready", "completed", "cancelled"].includes(value);
}

export function getCustomerOrderStatusLabel(status: CustomerOrderStatus): string {
  switch (status) {
    case "pending":
      return "Received";
    case "confirmed":
      return "Preparing";
    case "ready":
      return "Ready";
    case "completed":
      return "Collected";
    case "cancelled":
      return "Cancelled";
  }
}

export async function getCustomerOrders(): Promise<CustomerOrder[]> {
  const { data, error } = await createClient()
    .from("customer_orders")
    .select(
      "id,order_number,customer_name,customer_email,customer_phone,whatsapp,fulfillment_method,delivery_address,status,payment_status,payment_method,order_source,subtotal,delivery_distance_km,delivery_fee,total_amount,created_at,customer_order_items(id,item_name,quantity,unit_price,line_total)",
    )
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as CustomerOrder[];
}

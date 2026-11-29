import type { CartItem } from "@/features/cart/services/cart-storage";
import type { DeliveryEstimate } from "@/features/orders/services/delivery-estimate";

export type Fulfillment = "delivery" | "collection";

export type PlacedOrderSummary = {
  items: CartItem[];
  fulfillment: Fulfillment;
  whatsapp: string;
  address: string;
  subtotal: number;
  estimate: DeliveryEstimate | null;
};

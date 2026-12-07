import { createClient } from "@/lib/supabase/client";
import type { StaffPaymentMethod } from "@/features/orders/services/staff-orders";

export type DailySales = {
  date: string;
  total: number;
};

export type DashboardRecentOrder = {
  id: string;
  orderNumber: string;
  customerName: string;
  itemCount: number;
  totalAmount: number;
  status: string;
  orderSource: "customer" | "staff";
  paymentMethod: "online" | "test" | StaffPaymentMethod;
  paymentStatus: "unpaid" | "pending" | "paid" | "failed";
};

export type PopularProduct = {
  name: string;
  quantitySold: number;
  price: number;
};

export type StaffDashboardSummary = {
  periodSales: number;
  periodOrderCount: number;
  inProgressCount: number;
  completedCount: number;
  previousPeriodSales: number;
  previousPeriodOrderCount: number;
  dailySales: DailySales[];
  recentOrders: DashboardRecentOrder[];
  popularProducts: PopularProduct[];
};

type NumericInput = number | string;

type RawDailySales = {
  date: string;
  total: NumericInput;
};

type RawRecentOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  item_count: NumericInput;
  total_amount: NumericInput;
  status: string;
  order_source: "customer" | "staff";
  payment_method: "online" | "test" | StaffPaymentMethod;
  payment_status: "unpaid" | "pending" | "paid" | "failed";
};

type RawPopularProduct = {
  name: string;
  quantity_sold: NumericInput;
  price: NumericInput;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readNumber(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isNumericInput(value: unknown): value is NumericInput {
  return readNumber(value) !== null;
}

function readArray<T>(
  value: unknown,
  isValue: (entry: unknown) => entry is T,
): T[] {
  if (!Array.isArray(value) || !value.every(isValue)) {
    throw new Error("The staff dashboard returned data in an unexpected format.");
  }
  return value.filter(isValue);
}

function isDailySales(value: unknown): value is RawDailySales {
  return (
    isRecord(value) &&
    typeof value.date === "string" &&
    isNumericInput(value.total)
  );
}

function isRecentOrder(value: unknown): value is RawRecentOrder {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.order_number === "string" &&
    typeof value.customer_name === "string" &&
    isNumericInput(value.item_count) &&
    isNumericInput(value.total_amount) &&
    typeof value.status === "string" &&
    (value.order_source === "customer" || value.order_source === "staff") &&
    (value.payment_method === "online" ||
      value.payment_method === "test" ||
      value.payment_method === "card" ||
      value.payment_method === "cash") &&
    (value.payment_status === "unpaid" ||
      value.payment_status === "pending" ||
      value.payment_status === "paid" ||
      value.payment_status === "failed")
  );
}

function isPopularProduct(value: unknown): value is RawPopularProduct {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    isNumericInput(value.quantity_sold) &&
    isNumericInput(value.price)
  );
}

function requiredNumber(record: Record<string, unknown>, key: string): number {
  const value = readNumber(record[key]);
  if (value === null) {
    throw new Error("The staff dashboard returned data in an unexpected format.");
  }
  return value;
}

export async function getStaffDashboardSummary(
  startDate: string,
  endDate: string,
): Promise<StaffDashboardSummary> {
  const { data, error } = await createClient().rpc(
    "get_staff_dashboard_summary_for_range",
    {
      p_start_date: startDate,
      p_end_date: endDate,
    },
  );
  if (error) throw error;

  if (!isRecord(data)) {
    throw new Error("The staff dashboard returned data in an unexpected format.");
  }

  const dailySales = readArray(data.daily_sales, isDailySales);
  const recentOrders = readArray(data.recent_orders, isRecentOrder);
  const popularProducts = readArray(data.popular_products, isPopularProduct);

  return {
    periodSales: requiredNumber(data, "period_sales"),
    periodOrderCount: requiredNumber(data, "period_order_count"),
    inProgressCount: requiredNumber(data, "in_progress_count"),
    completedCount: requiredNumber(data, "completed_count"),
    previousPeriodSales: requiredNumber(data, "previous_period_sales"),
    previousPeriodOrderCount: requiredNumber(data, "previous_period_order_count"),
    dailySales: dailySales.map((entry) => ({
      date: entry.date,
      total: readNumber(entry.total) ?? 0,
    })),
    recentOrders: recentOrders.map((entry) => ({
      id: entry.id,
      orderNumber: entry.order_number,
      customerName: entry.customer_name,
      itemCount: readNumber(entry.item_count) ?? 0,
      totalAmount: readNumber(entry.total_amount) ?? 0,
      status: entry.status,
      orderSource: entry.order_source,
      paymentMethod: entry.payment_method,
      paymentStatus: entry.payment_status,
    })),
    popularProducts: popularProducts.map((entry) => ({
      name: entry.name,
      quantitySold: readNumber(entry.quantity_sold) ?? 0,
      price: readNumber(entry.price) ?? 0,
    })),
  };
}

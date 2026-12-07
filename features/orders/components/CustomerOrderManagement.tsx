"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getCustomerOrders,
  isCustomerOrderStatus,
  type CustomerOrder,
  type CustomerOrderStatus,
} from "@/features/orders/services/customer-orders";
import {
  confirmStaffOrderPayment,
  updateStaffCustomerOrderStatus,
} from "@/features/orders/services/staff-orders";
import { createClient } from "@/lib/supabase/client";
import styles from "@/theme/features/orders/components/CustomerOrderManagement.module.css";

const ORDER_STATUSES: { value: CustomerOrderStatus; label: string }[] = [
  { value: "pending", label: "Received" },
  { value: "confirmed", label: "Preparing" },
  { value: "ready", label: "Ready" },
  { value: "completed", label: "Collected" },
  { value: "cancelled", label: "Cancelled" },
];

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(price);
}

function getStatusLabel(status: CustomerOrderStatus): string {
  return ORDER_STATUSES.find((item) => item.value === status)?.label ?? status;
}

function getStatusClass(status: CustomerOrderStatus): string {
  return styles[`status${status[0].toUpperCase()}${status.slice(1)}`];
}

function formatContact(value: string | null | undefined): string {
  return value?.trim() || "—";
}

function getLocalDateValue(value: string): string {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getPaymentStatusLabel(status: CustomerOrder["payment_status"]): string {
  switch (status) {
    case "unpaid":
      return "Unpaid";
    case "pending":
      return "Pending";
    case "paid":
      return "Paid";
    case "failed":
      return "Failed";
  }
}

function getPaymentMethodLabel(method: CustomerOrder["payment_method"]): string {
  switch (method) {
    case "online":
      return "Online";
    case "test":
      return "Test card submission";
    case "card":
      return "Card";
    case "cash":
      return "Cash";
  }
}

export default function CustomerOrderManagement() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmingPaymentId, setConfirmingPaymentId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [orderNumberFilter, setOrderNumberFilter] = useState("");
  const [orderDateFilter, setOrderDateFilter] = useState("");
  const normalizedOrderNumberFilter = orderNumberFilter.trim().toUpperCase();
  const activeOrders = orders.filter(
    (order) => order.status !== "completed" && order.status !== "cancelled",
  );
  const filteredOrders = activeOrders.filter((order) => {
    const matchesOrderNumber =
      !normalizedOrderNumberFilter ||
      order.order_number.toUpperCase().includes(normalizedOrderNumberFilter);
    const matchesDate =
      !orderDateFilter || getLocalDateValue(order.created_at) === orderDateFilter;

    return matchesOrderNumber && matchesDate;
  });
  const hasFilters = Boolean(normalizedOrderNumberFilter || orderDateFilter);
  const openOrderCount = filteredOrders.filter(
    (order) => order.status === "pending" || order.status === "confirmed" || order.status === "ready",
  ).length;
  const paymentAttentionCount = filteredOrders.filter(
    (order) => order.status !== "cancelled" && order.payment_status !== "paid",
  ).length;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const supabase = createClient();
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;

        if (!user) {
          router.replace("/management/manangement-system");
          return;
        }

        const { data: staff, error: staffError } = await supabase
          .from("staff_profiles")
          .select("is_active")
          .eq("id", user.id)
          .maybeSingle();
        if (staffError) throw staffError;

        if (!staff?.is_active) {
          router.replace("/management/manangement-system");
          return;
        }

        const customerOrders = await getCustomerOrders();
        if (active) setOrders(customerOrders);
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Unable to load customer orders.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleStatusChange(order: CustomerOrder, status: CustomerOrderStatus) {
    setUpdatingStatusId(order.id);
    setActionNotice(null);
    setActionError(null);
    setOrders((current) =>
      current.map((item) => (item.id === order.id ? { ...item, status } : item)),
    );
    try {
      await updateStaffCustomerOrderStatus(order.id, status);
      setActionNotice(`Order ${order.order_number} updated to ${getStatusLabel(status)}.`);
    } catch (cause) {
      setOrders((current) =>
        current.map((item) =>
          item.id === order.id ? { ...item, status: order.status } : item,
        ),
      );
      setActionError(
        cause instanceof Error ? cause.message : "Unable to update this order status.",
      );
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleConfirmPayment(order: CustomerOrder) {
    setConfirmingPaymentId(order.id);
    setActionNotice(null);
    setActionError(null);
    try {
      await confirmStaffOrderPayment(order.id);
      setOrders((current) =>
        current.map((item) =>
          item.id === order.id ? { ...item, payment_status: "paid" } : item,
        ),
      );
      setActionNotice(`Payment confirmed for ${order.order_number}.`);
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : "Unable to confirm this payment.",
      );
    } finally {
      setConfirmingPaymentId(null);
    }
  }

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Operations</p>
          <h1 className={styles.title}>Customer orders</h1>
          <p className={styles.description}>
            Review customer orders and update fulfillment. Collected and cancelled orders are kept in records but hidden from this active list.
          </p>
        </div>
      </header>

      {loading && <p role="status">Loading customer orders…</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {actionError && <p className={styles.error} role="alert">{actionError}</p>}
      {actionNotice && <p className={styles.notice} role="status">{actionNotice}</p>}

      {!loading && !error && (
        <div className={styles.summary} aria-label="Order overview">
          <article className={styles.summaryCard}>
            <span>Active orders found</span>
            <strong>{filteredOrders.length}</strong>
          </article>
          <article className={styles.summaryCard}>
            <span>In progress</span>
            <strong>{openOrderCount}</strong>
          </article>
          <article className={styles.summaryCard}>
            <span>Payment attention</span>
            <strong>{paymentAttentionCount}</strong>
          </article>
        </div>
      )}

      {!loading && !error && activeOrders.length > 0 && (
        <div
          className={styles.filters}
          role="group"
          aria-label="Filter customer orders"
        >
          <label className={styles.filterField}>
            <span>Order number</span>
            <input
              type="search"
              placeholder="Search order number"
              value={orderNumberFilter}
              onChange={(event) => setOrderNumberFilter(event.target.value)}
            />
          </label>
          <label className={styles.filterField}>
            <span>Order date</span>
            <input
              type="date"
              value={orderDateFilter}
              onChange={(event) => setOrderDateFilter(event.target.value)}
            />
          </label>
          <button
            type="button"
            className={styles.clearFilters}
            onClick={() => {
              setOrderNumberFilter("");
              setOrderDateFilter("");
            }}
            disabled={!hasFilters}
          >
            Clear filters
          </button>
          <p className={styles.resultsCount} aria-live="polite">
            Showing {filteredOrders.length} of {activeOrders.length} active orders
          </p>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className={styles.empty}>
          <span className={styles.emptyIcon} aria-hidden="true">✓</span>
          <div>
            <h2>No customer orders yet</h2>
            <p>Orders placed by customers will appear here for staff to review.</p>
          </div>
        </div>
      )}

      {!loading && !error && orders.length > 0 && activeOrders.length === 0 && (
        <div className={styles.empty} role="status">
          <span className={styles.emptyIcon} aria-hidden="true">✓</span>
          <div>
            <h2>No active orders</h2>
            <p>Collected and cancelled orders are hidden from this list but remain saved.</p>
          </div>
        </div>
      )}

      {!loading &&
        !error &&
        activeOrders.length > 0 &&
        filteredOrders.length === 0 && (
        <div className={styles.empty} role="status">
          <span className={styles.emptyIcon} aria-hidden="true">⌕</span>
          <div>
            <h2>No matching orders</h2>
            <p>Try a different order number or date, or clear the filters.</p>
          </div>
        </div>
      )}

      {!loading && !error && filteredOrders.length > 0 && (
        <div
          className={styles.tableWrap}
          role="region"
          aria-label="Customer orders"
          tabIndex={0}
        >
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer &amp; contact</th>
                <th scope="col">Items</th>
                <th scope="col">Fulfillment</th>
                <th scope="col">Payment</th>
                <th scope="col">Total</th>
                <th scope="col">Status</th>
                <th scope="col">Update status</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td className={styles.orderNumber}>{order.order_number}</td>
                  <td>
                    <div className={styles.contact}>
                      <strong>{formatContact(order.customer_name)}</strong>
                      <span>Phone: {formatContact(order.customer_phone)}</span>
                      <span>WhatsApp: {formatContact(order.whatsapp)}</span>
                    </div>
                  </td>
                  <td>
                    <ul className={styles.items}>
                      {order.customer_order_items.map((item) => (
                        <li key={item.id}>{item.item_name} × {item.quantity}</li>
                      ))}
                    </ul>
                  </td>
                  <td>
                    <div className={styles.contact}>
                      <strong>
                        {order.fulfillment_method === "delivery" ? "Delivery" : "Collection"}
                      </strong>
                      {order.delivery_address && <span>{order.delivery_address}</span>}
                    </div>
                  </td>
                  <td>
                    <div className={styles.contact}>
                      <strong>
                        {order.payment_method === "test" &&
                        order.payment_status === "pending"
                          ? "Awaiting staff review"
                          : getPaymentStatusLabel(order.payment_status)}
                      </strong>
                      <span>Method: {getPaymentMethodLabel(order.payment_method)}</span>
                    </div>
                  </td>
                  <td className={styles.total}>
                    {order.total_amount === null
                      ? "Pending"
                      : formatPrice(Number(order.total_amount))}
                  </td>
                  <td>
                    <span className={`${styles.status} ${getStatusClass(order.status)}`}>
                      {getStatusLabel(order.status)}
                    </span>
                  </td>
                  <td>
                    <div className={styles.actions}>
                      <select
                        aria-label={`Update status for order ${order.order_number}`}
                        className={styles.statusSelect}
                        value={order.status}
                        disabled={updatingStatusId !== null || confirmingPaymentId !== null}
                        onChange={(event) => {
                          const status = event.target.value;
                          if (isCustomerOrderStatus(status)) {
                            void handleStatusChange(order, status);
                          }
                        }}
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option key={status.value} value={status.value}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                      {order.order_source === "staff" &&
                        order.payment_method !== "online" &&
                        order.payment_status === "pending" && (
                          <button
                            type="button"
                            className={styles.confirmPayment}
                            disabled={confirmingPaymentId !== null || updatingStatusId !== null}
                            onClick={() => void handleConfirmPayment(order)}
                          >
                            {confirmingPaymentId === order.id
                              ? "Confirming…"
                              : "Confirm payment"}
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

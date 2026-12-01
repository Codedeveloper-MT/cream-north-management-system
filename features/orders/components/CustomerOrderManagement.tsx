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
import styles from "@/features/orders/components/CustomerOrderManagement.module.css";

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

export default function CustomerOrderManagement() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmingPaymentId, setConfirmingPaymentId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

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
      <h1 className={styles.title}>Customer orders</h1>
      <p className={styles.description}>Review new orders and update their progress.</p>

      {loading && <p role="status">Loading customer orders…</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {actionError && <p className={styles.error} role="alert">{actionError}</p>}
      {actionNotice && <p className={styles.notice} role="status">{actionNotice}</p>}

      {!loading && !error && orders.length === 0 && (
        <div className={styles.empty}>There are no customer orders yet.</div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.orderTable}>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer &amp; contact</th>
                <th scope="col">Items</th>
                <th scope="col">Total</th>
                <th scope="col">Status</th>
                <th scope="col">Update status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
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

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  getCustomerOrderStatusLabel,
  getCustomerOrders,
  type CustomerOrder,
} from "@/features/orders/services/customer-orders";
import PaymentCheckoutButton from "@/features/orders/components/PaymentCheckoutButton";
import styles from "@/features/orders/components/OrderHistory.module.css";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(price);
}

function getCheckoutNotice(): string | null {
  const checkoutResult = new URLSearchParams(window.location.search).get("checkout");
  if (checkoutResult === "returned") {
    return "You returned from Yoco. Payment will show as paid once Yoco confirms it.";
  }
  if (checkoutResult === "cancelled") {
    return "Checkout was cancelled. You can try paying again below.";
  }
  if (checkoutResult === "failed") {
    return "Yoco couldn't complete the payment. You can try again below.";
  }
  return null;
}

function subscribeToLocation(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

export default function OrderHistory() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const checkoutNotice = useSyncExternalStore(
    subscribeToLocation,
    getCheckoutNotice,
    () => null,
  );

  useEffect(() => {
    let active = true;

    getCustomerOrders()
      .then((customerOrders) => {
        if (active) setOrders(customerOrders);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Unable to load your orders.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className={styles.page} aria-labelledby="orders-title">
      <p className={styles.eyebrow}>Your account</p>
      <h1 id="orders-title" className={styles.title}>
        Your orders
      </h1>
      <p className={styles.note}>Orders placed with your account appear here.</p>

      {checkoutNotice && (
        <p className={styles.paymentNotice} role="status">{checkoutNotice}</p>
      )}
      {loading && <p role="status">Loading your orders…</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {!loading && !error && orders.length === 0 && (
        <div className={styles.empty}>
          <p>You haven&apos;t placed an order yet.</p>
          <Link href="/menu" className={styles.link}>Browse the menu</Link>
        </div>
      )}

      <div className={styles.orders}>
        {orders.map((order) => (
          <article className={styles.order} key={order.id}>
            <header className={styles.orderHeader}>
              <div>
                <h2>Order {order.order_number}</h2>
                <p>{new Intl.DateTimeFormat("en-ZA", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(order.created_at))}</p>
              </div>
              <span className={styles.status}>
                {getCustomerOrderStatusLabel(order.status)}
              </span>
            </header>
            <p className={styles.fulfillment}>
              {order.fulfillment_method === "delivery" ? "Delivery" : "Collection"}
              {order.delivery_address ? ` · ${order.delivery_address}` : ""}
              {order.delivery_distance_km !== null
                ? ` · ${Number(order.delivery_distance_km)} km from Cream North`
                : ""}
            </p>
            <p className={styles.paymentStatus}>
              Payment: {order.payment_status === "pending"
                ? "Awaiting payment"
                : order.payment_status}
            </p>
            {order.payment_status !== "paid" &&
              order.status !== "cancelled" &&
              order.total_amount !== null && (
                <div className={styles.payOrder}>
                  <PaymentCheckoutButton
                    orderNumber={order.order_number}
                    amount={Number(order.total_amount)}
                    className={styles.payButton}
                  />
                </div>
              )}
            <ul className={styles.items}>
              {order.customer_order_items.map((item) => (
                <li key={item.id}>
                  <span>{item.item_name} × {item.quantity}</span>
                  <strong>{formatPrice(Number(item.line_total))}</strong>
                </li>
              ))}
            </ul>
            <div className={styles.total}>
              <span>Items subtotal</span>
              <strong>{formatPrice(Number(order.subtotal))}</strong>
            </div>
            {order.fulfillment_method === "delivery" && (
              <>
                <div className={styles.total}>
                  <span>Delivery fee</span>
                  <strong>
                    {order.delivery_fee === null
                      ? "Being confirmed by staff"
                      : formatPrice(Number(order.delivery_fee))}
                  </strong>
                </div>
                {order.total_amount !== null && (
                  <div className={styles.total}>
                    <span>Total</span>
                    <strong>{formatPrice(Number(order.total_amount))}</strong>
                  </div>
                )}
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

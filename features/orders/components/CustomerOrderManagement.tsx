"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getCustomerOrders,
  type CustomerOrder,
} from "@/features/orders/services/customer-orders";
import { createClient } from "@/lib/supabase/client";
import styles from "@/features/orders/components/CustomerOrderManagement.module.css";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(price);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function CustomerOrderManagement() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <section className={styles.page}>
      <p className={styles.eyebrow}>Management</p>
      <h1 className={styles.title}>Customer orders</h1>
      <p className={styles.description}>
        Review customer orders and their automatically calculated GPS delivery estimates.
      </p>

      {loading && <p role="status">Loading customer orders…</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {!loading && !error && orders.length === 0 && (
        <div className={styles.empty}>There are no customer orders yet.</div>
      )}

      <div className={styles.orders}>
        {orders.map((order) => (
          <article className={styles.order} key={order.id}>
            <header className={styles.orderHeader}>
              <div>
                <h2>Order {order.id.slice(0, 8).toUpperCase()}</h2>
                <p>{formatDate(order.created_at)}</p>
              </div>
              <span className={styles.status}>{order.status}</span>
            </header>

            <dl className={styles.details}>
              <div><dt>Customer</dt><dd>{order.customer_name}</dd></div>
              <div><dt>Email</dt><dd>{order.customer_email}</dd></div>
              <div><dt>Phone</dt><dd>{order.customer_phone}</dd></div>
              {order.whatsapp && <div><dt>WhatsApp</dt><dd>{order.whatsapp}</dd></div>}
              <div>
                <dt>Fulfilment</dt>
                <dd>{order.fulfillment_method === "delivery" ? "Delivery" : "Collection"}</dd>
              </div>
              {order.delivery_address && <div><dt>Address</dt><dd>{order.delivery_address}</dd></div>}
            </dl>

            <ul className={styles.items}>
              {order.customer_order_items.map((item) => (
                <li key={item.id}>
                  <span>{item.item_name} × {item.quantity}</span>
                  <strong>{formatPrice(Number(item.line_total))}</strong>
                </li>
              ))}
            </ul>

            <div className={styles.amount}>
              <span>Items subtotal</span>
              <strong>{formatPrice(Number(order.subtotal))}</strong>
            </div>
            {order.fulfillment_method === "delivery" && (
              <>
                <div className={styles.amount}>
                  <span>GPS distance estimate</span>
                  <strong>
                    {order.delivery_distance_km === null
                      ? "Unavailable"
                      : `${Number(order.delivery_distance_km).toFixed(2)} km`}
                  </strong>
                </div>
                <div className={styles.amount}>
                  <span>Calculated delivery fee</span>
                  <strong>
                    {order.delivery_fee === null
                      ? "Not calculated"
                      : formatPrice(Number(order.delivery_fee))}
                  </strong>
                </div>
              </>
            )}
            {order.total_amount !== null && (
              <div className={styles.amount}>
                <span>Total</span>
                <strong>{formatPrice(Number(order.total_amount))}</strong>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

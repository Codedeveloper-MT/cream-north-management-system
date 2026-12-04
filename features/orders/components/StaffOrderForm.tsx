"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  createStaffOrder,
  type StaffOrderResult,
  type StaffPaymentMethod,
} from "@/features/orders/services/staff-orders";
import { createClient } from "@/lib/supabase/client";
import styles from "@/theme/features/orders/components/StaffOrderForm.module.css";

type MenuItem = {
  id: string;
  name: string;
  category: string | null;
  price: number;
};

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(price);
}

function getErrorMessage(cause: unknown): string {
  if (cause instanceof Error) return cause.message;
  return "Unable to create the order. Please try again.";
}

export default function StaffOrderForm() {
  const router = useRouter();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<StaffPaymentMethod | "">("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StaffOrderResult | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMenu() {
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

        const { data, error: menuError } = await supabase
          .from("menu_items")
          .select("id,name,category,price")
          .eq("status", "approved")
          .eq("is_available", true)
          .order("category", { ascending: true })
          .order("name", { ascending: true });
        if (menuError) throw menuError;

        if (active) {
          setMenuItems(
            (data ?? []).map((item) => ({
              id: item.id,
              name: item.name,
              category: item.category,
              price: Number(item.price),
            })),
          );
        }
      } catch (cause) {
        if (active) setError(getErrorMessage(cause));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMenu();
    return () => {
      active = false;
    };
  }, [router]);

  const selectedItems = useMemo(
    () => menuItems.filter((item) => (quantities[item.id] ?? 0) > 0),
    [menuItems, quantities],
  );
  const subtotal = selectedItems.reduce(
    (total, item) => total + item.price * quantities[item.id],
    0,
  );

  function changeQuantity(itemId: string, change: number) {
    setQuantities((current) => {
      const quantity = (current[itemId] ?? 0) + change;
      const next = { ...current };
      if (quantity <= 0) {
        delete next[itemId];
      } else {
        next[itemId] = Math.min(quantity, 999);
      }
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (selectedItems.length === 0) {
      setError("Add at least one menu item to the order.");
      return;
    }
    if (!paymentMethod) {
      setError("Choose card or cash.");
      return;
    }

    setSubmitting(true);
    try {
      const createdOrder = await createStaffOrder({
        items: selectedItems.map((item) => ({
          id: item.id,
          quantity: quantities[item.id],
        })),
        customerName,
        customerPhone,
        paymentMethod,
      });
      setResult(createdOrder);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <section className={styles.page} aria-labelledby="order-success-title">
        <div className={styles.success}>
          <p className={styles.eyebrow}>Order saved</p>
          <h1 id="order-success-title">In-store order created</h1>
          <p className={styles.reference}>{result.orderNumber}</p>
          <dl className={styles.confirmationDetails}>
            <div>
              <dt>Total</dt>
              <dd>{formatPrice(result.totalAmount)}</dd>
            </div>
            <div>
              <dt>Payment method</dt>
              <dd>{result.paymentMethod === "card" ? "Card" : "Cash"}</dd>
            </div>
            <div>
              <dt>Payment status</dt>
              <dd>Pending confirmation</dd>
            </div>
          </dl>
          <p className={styles.notice}>
            Confirm payment from the Orders page after the card terminal or cash payment
            has been received.
          </p>
          <div className={styles.actions}>
            <Link className={styles.secondaryButton} href="/management/customer-orders">
              Open orders
            </Link>
            <button
              className={styles.primaryButton}
              type="button"
              onClick={() => {
                setResult(null);
                setQuantities({});
                setCustomerName("");
                setCustomerPhone("");
                setPaymentMethod("");
              }}
            >
              Create another order
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.page} aria-labelledby="staff-order-title">
      <Link className={styles.backLink} href="/management/dashboard">
        ← Dashboard
      </Link>
      <p className={styles.eyebrow}>Point of sale</p>
      <h1 id="staff-order-title" className={styles.title}>Create in-store order</h1>
      <p className={styles.lead}>
        Add the customer&apos;s items and record whether they will pay by card or cash.
      </p>

      {loading && <p role="status">Loading available menu items…</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!loading && !error && menuItems.length === 0 && (
        <p className={styles.empty}>There are no approved menu items available to order.</p>
      )}

      {!loading && menuItems.length > 0 && (
        <form className={styles.layout} onSubmit={handleSubmit}>
          <div className={styles.mainColumn}>
            <section className={styles.panel} aria-labelledby="customer-details-title">
              <h2 id="customer-details-title">Customer</h2>
              <div className={styles.customerFields}>
                <label>
                  <span>Name (optional)</span>
                  <input
                    maxLength={120}
                    onChange={(event) => setCustomerName(event.target.value)}
                    placeholder="Walk-in customer"
                    value={customerName}
                  />
                </label>
                <label>
                  <span>Phone number (optional)</span>
                  <input
                    autoComplete="tel"
                    maxLength={40}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    type="tel"
                    value={customerPhone}
                  />
                </label>
              </div>
            </section>

            <section className={styles.panel} aria-labelledby="menu-items-title">
              <h2 id="menu-items-title">Available menu items</h2>
              <div className={styles.menuList}>
                {menuItems.map((item) => {
                  const quantity = quantities[item.id] ?? 0;
                  return (
                    <article className={styles.menuItem} key={item.id}>
                      <div>
                        {item.category && <p className={styles.category}>{item.category}</p>}
                        <h3>{item.name}</h3>
                        <strong>{formatPrice(item.price)}</strong>
                      </div>
                      {quantity > 0 ? (
                        <div className={styles.quantity} aria-label={`${item.name} quantity`}>
                          <button
                            type="button"
                            aria-label={`Remove one ${item.name}`}
                            onClick={() => changeQuantity(item.id, -1)}
                          >
                            −
                          </button>
                          <span>{quantity}</span>
                          <button
                            type="button"
                            aria-label={`Add one ${item.name}`}
                            disabled={quantity >= 999}
                            onClick={() => changeQuantity(item.id, 1)}
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          className={styles.addButton}
                          onClick={() => changeQuantity(item.id, 1)}
                          type="button"
                        >
                          Add
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          </div>

          <aside className={styles.sideColumn}>
            <section className={styles.panel} aria-labelledby="payment-title">
              <h2 id="payment-title">Payment method</h2>
              <p className={styles.helper}>
                Payment remains pending until confirmed in Orders. Process card
                payments on your physical terminal.
              </p>
              <div className={styles.paymentOptions}>
                <label className={paymentMethod === "card" ? styles.selectedPayment : ""}>
                  <input
                    checked={paymentMethod === "card"}
                    name="paymentMethod"
                    onChange={() => setPaymentMethod("card")}
                    type="radio"
                    value="card"
                  />
                  <span>
                    <strong>Card</strong>
                    <small>Record payment from the card terminal</small>
                  </span>
                </label>
                <label className={paymentMethod === "cash" ? styles.selectedPayment : ""}>
                  <input
                    checked={paymentMethod === "cash"}
                    name="paymentMethod"
                    onChange={() => setPaymentMethod("cash")}
                    type="radio"
                    value="cash"
                  />
                  <span>
                    <strong>Cash</strong>
                    <small>Record cash paid at the counter</small>
                  </span>
                </label>
              </div>
            </section>

            <section className={styles.panel} aria-labelledby="order-summary-title">
              <h2 id="order-summary-title">Order summary</h2>
              {selectedItems.length === 0 ? (
                <p className={styles.helper}>Add menu items to start this order.</p>
              ) : (
                <ul className={styles.summaryItems}>
                  {selectedItems.map((item) => (
                    <li key={item.id}>
                      <span>{item.name} × {quantities[item.id]}</span>
                      <strong>{formatPrice(item.price * quantities[item.id])}</strong>
                    </li>
                  ))}
                </ul>
              )}
              <p className={styles.total}>
                <span>Total</span>
                <strong>{formatPrice(subtotal)}</strong>
              </p>
              <button
                className={styles.primaryButton}
                disabled={submitting || selectedItems.length === 0}
                type="submit"
              >
                {submitting ? "Creating order…" : "Create order"}
              </button>
            </section>
          </aside>
        </form>
      )}
    </section>
  );
}

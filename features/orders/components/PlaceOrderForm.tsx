"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import styles from "@/features/orders/components/PlaceOrderForm.module.css";

export default function PlaceOrderForm() {
  const [message, setMessage] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("Order placement is not connected yet. No order has been placed.");
  }

  return (
    <section className={styles.page} aria-labelledby="place-order-title">
      <p className={styles.eyebrow}>Almost there</p>
      <h1 id="place-order-title" className={styles.title}>
        Your order
      </h1>

      <div className={styles.columns}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Your contact details</h2>
          <p className={styles.description}>
            We&apos;ll use these details if we need to contact you about your order.
          </p>

          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span>Full name</span>
              <input name="name" type="text" autoComplete="name" placeholder="Your full name" required />
            </label>

            <label className={styles.field}>
              <span>Phone number</span>
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="071 234 5678"
                required
              />
            </label>

            <label className={styles.field}>
              <span>WhatsApp number</span>
              <input
                name="whatsapp"
                type="tel"
                autoComplete="tel"
                placeholder="071 234 5678"
                required
              />
            </label>

            <p className={styles.collection}>
              <span aria-hidden="true">📍</span>
              Collection at Cream North, Esikhawini. We&apos;ll update your order when it is ready.
            </p>

            {message && (
              <p className={styles.message} role="alert">
                {message}
              </p>
            )}

            <button className={styles.submit} type="submit">
              Place my order <span aria-hidden="true">→</span>
            </button>
          </form>
        </section>

        <aside className={styles.panel} aria-label="Basket summary">
          <h2 className={styles.basketTitle}>
            Basket <span>0 items</span>
          </h2>
          <p className={styles.empty}>
            Your basket is empty. <Link href="/menu">Browse the menu</Link>
          </p>
          <div className={styles.total}>
            <strong>Total</strong>
            <strong>R 0.00</strong>
          </div>
        </aside>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import styles from "@/features/tracking/components/TrackOrderForm.module.css";

export default function TrackOrderForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState("Your order progress will appear here.");

  useEffect(() => {
    const form = formRef.current;
    const orderNumber = new URLSearchParams(window.location.search).get("orderNumber");
    const field = form?.elements.namedItem("orderNumber");
    if (orderNumber && field instanceof HTMLInputElement) field.value = orderNumber;
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("Order tracking is not connected yet. No order status was retrieved.");
  }

  return (
    <section className={styles.page} aria-labelledby="track-order-title">
      <p className={styles.eyebrow}>Order updates</p>
      <h1 id="track-order-title" className={styles.title}>
        Track your order
      </h1>

      <section className={styles.panel} aria-label="Track an order">
        <form ref={formRef} className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.field}>
            <span>Order number</span>
            <input
              name="orderNumber"
              type="text"
              autoComplete="off"
              placeholder="CN-1001"
              required
            />
          </label>

          <label className={styles.field}>
            <span>Phone number</span>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="Number used when ordering"
              required
            />
          </label>

          <button className={styles.submit} type="submit">
            Check status
          </button>
        </form>

        <p className={styles.progress} role="status" aria-live="polite">
          {message}
        </p>
      </section>
    </section>
  );
}

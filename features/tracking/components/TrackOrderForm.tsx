"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  getTrackedOrder,
  type TrackedOrder,
} from "@/features/tracking/services/order-tracking";
import styles from "@/theme/features/tracking/components/TrackOrderForm.module.css";

const ORDER_STAGES = [
  { value: "pending", label: "Received" },
  { value: "confirmed", label: "Preparing" },
  { value: "ready", label: "Ready" },
  { value: "completed", label: "Collected" },
] as const;

function getStatusLabel(status: TrackedOrder["status"]): string {
  if (status === "pending") return "Received";
  if (status === "confirmed") return "Preparing";
  if (status === "ready") return "Ready";
  if (status === "completed") return "Collected";
  return "Cancelled";
}

export default function TrackOrderForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [trackedPhone, setTrackedPhone] = useState("");
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("orderNumber");
    const field = formRef.current?.elements.namedItem("orderNumber");
    if (reference && field instanceof HTMLInputElement) field.value = reference;
  }, []);

  async function checkOrder(reference: string, contactNumber: string) {
    setLoading(true);
    setError(null);
    try {
      const result = await getTrackedOrder(reference, contactNumber);
      setTrackedOrder(result);
      setTrackedPhone(contactNumber);
      if (!result) {
        setError("We couldn’t find an order matching those details. Check the order number and phone number.");
      }
    } catch (cause) {
      setTrackedOrder(null);
      setError(cause instanceof Error ? cause.message : "Unable to check this order.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    void checkOrder(
      String(formData.get("orderNumber") ?? ""),
      String(formData.get("phone") ?? ""),
    );
  }

  const currentStage = trackedOrder
    ? ORDER_STAGES.findIndex((stage) => stage.value === trackedOrder.status)
    : -1;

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
              placeholder="CN000000001"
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

          <button className={styles.submit} type="submit" disabled={loading}>
            {loading ? "Checking…" : "Check status"}
          </button>
        </form>

        {loading && (
          <p className={styles.progress} role="status">Checking your order status…</p>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}

        {trackedOrder && !error && (
          <section className={styles.result} aria-live="polite">
            <div className={styles.resultHeading}>
              <div>
                <h2>Order {trackedOrder.orderNumber}</h2>
                <p>Current status</p>
              </div>
              <span className={`${styles.status} ${styles[`status${trackedOrder.status[0].toUpperCase()}${trackedOrder.status.slice(1)}`]}`}>
                {getStatusLabel(trackedOrder.status)}
              </span>
            </div>

            {trackedOrder.status === "cancelled" ? (
              <p className={styles.cancelled}>This order has been cancelled.</p>
            ) : (
              <ol className={styles.steps} aria-label="Order progress">
                {ORDER_STAGES.map((stage, index) => (
                  <li
                    key={stage.value}
                    className={index <= currentStage ? styles.stepComplete : styles.step}
                    aria-current={index === currentStage ? "step" : undefined}
                  >
                    <span aria-hidden="true" />
                    {stage.label}
                  </li>
                ))}
              </ol>
            )}

            <button
              className={styles.refresh}
              type="button"
              disabled={loading}
              onClick={() => void checkOrder(trackedOrder.orderNumber, trackedPhone)}
            >
              Refresh status
            </button>
          </section>
        )}
      </section>
    </section>
  );
}

"use client";

import Link from "next/link";
import styles from "@/features/orders/components/OrderHistory.module.css";

export default function OrderHistory() {
  return (
    <section className={styles.page} aria-labelledby="orders-title">
      <p className={styles.eyebrow}>Your account</p>
      <h1 id="orders-title" className={styles.title}>
        Your orders
      </h1>
      <p className={styles.note}>
        Order history will be available when the ordering service is connected.
      </p>

      <div className={styles.empty}>
        <p>Your orders will appear here after order placement is connected.</p>
        <Link href="/track-order" className={styles.link}>
          Track an order
        </Link>
      </div>
    </section>
  );
}

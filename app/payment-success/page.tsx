import Link from "next/link";
import styles from "@/theme/features/orders/components/PaymentSuccess.module.css";

export default function PaymentSuccessPage() {
  return (
    <section className={styles.page} aria-label="Payment confirmation">
      <section className={styles.panel} aria-labelledby="payment-success-title">
        <span className={styles.icon} aria-hidden="true">✓</span>
        <p className={styles.eyebrow}>Cream North</p>
        <h1 id="payment-success-title" className={styles.title}>
          Payment successful
        </h1>
        <p className={styles.message}>
          Test payment successful · No real money was charged.
        </p>
        <Link href="/menu" className={styles.done}>
          Done
        </Link>
      </section>
    </section>
  );
}

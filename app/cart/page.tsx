import Link from "next/link";
import styles from "./cart.module.css";

export default function Cart() {
  return (
    <section className={styles.page} aria-labelledby="cart-title">
      <p className={styles.eyebrow}>Almost there</p>
      <h1 id="cart-title" className={styles.title}>
        Your basket
      </h1>

      <div className={styles.empty}>
        <p>Your basket is empty.</p>
        <Link href="/menu" className={styles.button}>
          Browse the menu
        </Link>
      </div>
    </section>
  );
}

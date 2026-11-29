import CartContents from "@/features/cart/components/CartContents";
import styles from "./cart.module.css";

export default function Cart() {
  return (
    <section className={styles.page} aria-labelledby="cart-title">
      <p className={styles.eyebrow}>Almost there</p>
      <h1 id="cart-title" className={styles.title}>
        Your basket
      </h1>

      <CartContents />
    </section>
  );
}

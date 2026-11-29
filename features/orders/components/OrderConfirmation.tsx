import Link from "next/link";
import type { PlacedOrderSummary } from "@/features/orders/types";
import { formatPrice } from "@/features/orders/format-price";
import YocoCheckoutButton from "@/features/orders/components/YocoCheckoutButton";
import styles from "@/features/orders/components/PlaceOrderForm.module.css";

type Props = {
  orderNumber: string;
  order: PlacedOrderSummary;
  message: string | null;
};

export default function OrderConfirmation({
  orderNumber,
  order,
  message,
}: Props) {
  const deliveryFee = order.estimate?.fee ?? 0;
  const total = order.subtotal + deliveryFee;

  return (
    <div className={styles.confirmationPage}>
      <section className={styles.panel} aria-labelledby="order-reference-title">
        <h2 id="order-reference-title" className={styles.panelTitle}>
          Your order number
        </h2>
        <div className={styles.orderReference}>
          <span>Order reference</span>
          <strong>{orderNumber}</strong>
          <p>Keep this number for tracking your order.</p>
        </div>
      </section>

      <section className={styles.panel} aria-labelledby="order-summary-title">
        <h2 id="order-summary-title" className={styles.panelTitle}>
          Order summary
        </h2>
        <ul className={styles.items}>
          {order.items.map((item) => (
            <li className={styles.item} key={item.id}>
              <span>{item.name} × {item.quantity}</span>
              <strong>{formatPrice(item.price * item.quantity)}</strong>
            </li>
          ))}
        </ul>
        {order.fulfillment === "delivery" && order.estimate && (
          <div className={styles.amount}>
            <span>Delivery</span>
            <strong>{formatPrice(deliveryFee)}</strong>
          </div>
        )}
        <div className={`${styles.amount} ${styles.total}`}>
          <span>Total</span>
          <strong>{formatPrice(total)}</strong>
        </div>
        <p className={styles.description}>
          {order.fulfillment === "delivery"
            ? order.address
            : "Collection at Cream North, Esikhawini."}
        </p>
      </section>

      <section className={styles.paymentPanel} aria-label="Secure payment">
        <p className={styles.paymentNote}>
          Continue to Yoco&apos;s secure hosted checkout to pay. Your card details are handled by Yoco.
        </p>
        {message && <p className={styles.message} role="alert">{message}</p>}
        <YocoCheckoutButton
          orderNumber={orderNumber}
          amount={total}
          className={styles.submit}
        />
        <Link href="/order" className={styles.orderLink}>
          View your orders
        </Link>
      </section>
    </div>
  );
}

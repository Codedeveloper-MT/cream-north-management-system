import Link from "next/link";
import type { CartItem } from "@/features/cart/services/cart-storage";
import type { DeliveryEstimate } from "@/features/orders/services/delivery-estimate";
import type { Fulfillment } from "@/features/orders/types";
import { formatPrice } from "@/features/orders/format-price";
import styles from "@/features/orders/components/PlaceOrderForm.module.css";

type Props = {
  items: CartItem[];
  fulfillment: Fulfillment | null;
  address: string;
  whatsapp: string;
  deliveryEstimate: DeliveryEstimate | null;
  error: string | null;
};

export default function OrderBasketSummary({
  items,
  fulfillment,
  address,
  whatsapp,
  deliveryEstimate,
  error,
}: Props) {
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );

  return (
    <aside className={styles.panel} aria-label="Basket summary">
      <h2 className={styles.basketTitle}>
        Basket <span>{itemCount} {itemCount === 1 ? "item" : "items"}</span>
      </h2>
      {error && <p className={styles.message} role="alert">{error}</p>}

      {items.length === 0 ? (
        <p className={styles.empty}>
          Your basket is empty. <Link href="/menu">Browse the menu</Link>
        </p>
      ) : (
        <ul className={styles.items}>
          {items.map((item) => (
            <li className={styles.item} key={item.id}>
              <span>
                {item.name} × {item.quantity}
                {item.isOnSale && <small className={styles.saleBadge}>Sale</small>}
              </span>
              <strong>{formatPrice(item.price * item.quantity)}</strong>
            </li>
          ))}
        </ul>
      )}

      <dl className={styles.orderDetails}>
        <div>
          <dt>Fulfilment</dt>
          <dd>
            {fulfillment === "delivery"
              ? "Delivery"
              : fulfillment === "collection"
                ? "Collection"
                : "Not selected"}
          </dd>
        </div>
        {fulfillment === "delivery" && address.trim() && (
          <div>
            <dt>Delivery address</dt>
            <dd>{address.trim()}</dd>
          </div>
        )}
        {whatsapp.trim() && (
          <div>
            <dt>WhatsApp</dt>
            <dd>{whatsapp.trim()}</dd>
          </div>
        )}
      </dl>

      {fulfillment === "delivery" ? (
        <>
          <div className={styles.amount}>
            <span>Items subtotal</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>
          <div className={styles.amount}>
            <span>Estimated distance</span>
            <strong>
              {deliveryEstimate
                ? `${deliveryEstimate.distanceKm.toFixed(2)} km`
                : "Waiting for location"}
            </strong>
          </div>
          <div className={styles.amount}>
            <span>Estimated delivery fee</span>
            <strong>
              {deliveryEstimate
                ? formatPrice(deliveryEstimate.fee)
                : "Not calculated"}
            </strong>
          </div>
          <div className={`${styles.amount} ${styles.total}`}>
            <span>Estimated total</span>
            <strong>
              {deliveryEstimate
                ? formatPrice(subtotal + deliveryEstimate.fee)
                : "Waiting for location"}
            </strong>
          </div>
        </>
      ) : (
        <div className={styles.amount}>
          <span>{fulfillment === "collection" ? "Total" : "Items subtotal"}</span>
          <strong>{formatPrice(subtotal)}</strong>
        </div>
      )}
    </aside>
  );
}

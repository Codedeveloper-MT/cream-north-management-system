"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  clearCart,
  getCartSnapshot,
  getServerCartSnapshot,
  removeFromCart,
  subscribeToCart,
  updateCartQuantity,
} from "@/features/cart/services/cart-storage";
import styles from "@/theme/features/cart/components/CartContents.module.css";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(price);
}

function getErrorMessage(cause: unknown): string {
  if (cause instanceof Error) return cause.message;
  return "Unable to update your cart.";
}

export default function CartContents() {
  const [actionError, setActionError] = useState<string | null>(null);
  const cart = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot
  );
  const items = cart.items;
  const error = actionError ?? cart.error;

  const update = (operation: () => void) => {
    try {
      operation();
      setActionError(null);
    } catch (cause) {
      setActionError(getErrorMessage(cause));
    }
  };

  const totalItems = items.reduce((total, item) => total + item.quantity, 0);
  const totalPrice = items.reduce((total, item) => total + item.price * item.quantity, 0);

  return (
    <>
      {error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => update(clearCart)}>
            Clear saved cart
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className={styles.empty}>
          <p>Please select items from the menu before viewing your cart.</p>
          <Link href="/menu" className={styles.primaryButton}>
            Select items from the menu
          </Link>
        </div>
      ) : (
        <>
          <div className={styles.items}>
            {items.map((item) => (
              <article className={styles.item} key={item.id}>
                {item.imageUrl ? (
                  <Image
                    className={styles.image}
                    src={item.imageUrl}
                    alt=""
                    width={112}
                    height={88}
                    unoptimized
                  />
                ) : (
                  <div className={styles.imagePlaceholder} aria-hidden="true">
                    Cream North
                  </div>
                )}
                <div className={styles.itemDetails}>
                  {item.category && <p className={styles.category}>{item.category}</p>}
                  <h2>{item.name}</h2>
                  <div className={styles.priceLine}>
                    {item.isOnSale && (
                      <del className={styles.regularPrice}>
                        {formatPrice(item.regularPrice)}
                      </del>
                    )}
                    <strong>{formatPrice(item.price)}</strong>
                    {item.isOnSale && <span className={styles.saleBadge}>Sale</span>}
                  </div>
                </div>
                <div className={styles.itemControls}>
                  <div className={styles.quantity} aria-label={`Quantity for ${item.name}`}>
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name} quantity`}
                      disabled={item.quantity <= 1}
                      onClick={() =>
                        update(() => updateCartQuantity(item.id, item.quantity - 1))
                      }
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name} quantity`}
                      onClick={() =>
                        update(() => updateCartQuantity(item.id, item.quantity + 1))
                      }
                    >
                      +
                    </button>
                  </div>
                  <strong className={styles.lineTotal}>
                    {formatPrice(item.price * item.quantity)}
                  </strong>
                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() => update(() => removeFromCart(item.id))}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>

          <aside className={styles.summary} aria-label="Cart summary">
            <p>
              <span>Items</span>
              <strong>{totalItems}</strong>
            </p>
            <p className={styles.total}>
              <span>Total</span>
              <strong>{formatPrice(totalPrice)}</strong>
            </p>
            <p className={styles.priceNotice}>
              Prices are shown as listed when each item was added.
            </p>
            <div className={styles.summaryActions}>
              <Link href="/place-order" className={styles.secondaryButton}>
                Continue to checkout
              </Link>
              <button type="button" className={styles.clearButton} onClick={() => update(clearCart)}>
                Clear cart
              </button>
            </div>
          </aside>
        </>
      )}
    </>
  );
}

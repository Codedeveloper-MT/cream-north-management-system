"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "@/theme/features/orders/components/YocoCheckoutButton.module.css";

type Props = {
  orderNumber: string;
  amount: number;
  className: string;
};

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(price);
}

export default function YocoCheckoutButton({
  orderNumber,
  amount,
  className,
}: Props) {
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const dialogTitleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const attemptId = useRef<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (dialogOpen && !dialog.open) dialog.showModal();
    if (!dialogOpen && dialog.open) dialog.close();
  }, [dialogOpen]);

  async function startCheckout() {
    if (starting) return;

    const paymentWindow = window.open(
      "about:blank",
      "_blank",
      "popup,width=480,height=720",
    );
    if (paymentWindow) {
      paymentWindow.opener = null;
      paymentWindow.document.title = "Connecting to Yoco";
      paymentWindow.document.body.textContent = "Connecting to Yoco secure checkout…";
    }

    setStarting(true);
    setError(null);
    attemptId.current ??= crypto.randomUUID();

    try {
      const response = await fetch("/api/payments/yoco/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, attemptId: attemptId.current }),
      });
      const result = (await response.json()) as {
        checkoutUrl?: unknown;
        error?: unknown;
      };

      if (!response.ok) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Secure checkout is temporarily unavailable. Please try again.",
        );
      }
      if (typeof result.checkoutUrl !== "string") {
        throw new Error("Yoco did not return a secure checkout link.");
      }

      const checkoutUrl = new URL(result.checkoutUrl);
      if (
        checkoutUrl.protocol !== "https:" ||
        !(checkoutUrl.hostname === "yoco.com" || checkoutUrl.hostname.endsWith(".yoco.com"))
      ) {
        throw new Error("Yoco returned an invalid secure checkout link.");
      }

      if (paymentWindow && !paymentWindow.closed) {
        paymentWindow.location.assign(checkoutUrl.toString());
        setDialogOpen(false);
      } else {
        window.location.assign(checkoutUrl.toString());
      }
    } catch (cause) {
      if (paymentWindow && !paymentWindow.closed) paymentWindow.close();
      setError(
        cause instanceof Error
          ? cause.message
          : "Secure checkout is temporarily unavailable. Please try again.",
      );
      setStarting(false);
    }
  }

  return (
    <>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button
        className={className}
        type="button"
        onClick={() => {
          setError(null);
          setDialogOpen(true);
        }}
        disabled={starting}
        aria-haspopup="dialog"
      >
        Pay {formatPrice(amount)} securely with Yoco
      </button>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={dialogTitleId}
        onClose={() => setDialogOpen(false)}
      >
        <div className={styles.dialogHeader}>
          <h2 id={dialogTitleId}>Choose payment method</h2>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close payment options"
            onClick={() => setDialogOpen(false)}
            disabled={starting}
          >
            ×
          </button>
        </div>
        <div className={styles.dialogBody}>
          <p className={styles.dialogDescription}>
            Select how you&apos;d like to pay for your order.
          </p>
          <div className={styles.cardMethod}>
            <span className={styles.cardIcon} aria-hidden="true">▰</span>
            <span className={styles.cardDetails}>
              <strong>Credit or debit card</strong>
              <small>Visa · Mastercard</small>
            </span>
            <span className={styles.selectedMark} aria-label="Selected">✓</span>
          </div>
          <p className={styles.secureNote}>
            Card details are entered securely on Yoco&apos;s payment page. We never see or store your card details.
          </p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button
            className={styles.payButton}
            type="button"
            onClick={() => void startCheckout()}
            disabled={starting}
          >
            {starting ? "Connecting to Yoco…" : `Pay ${formatPrice(amount)}`}
          </button>
          <p className={styles.poweredBy}>Secure payments by <strong>Yoco</strong></p>
        </div>
      </dialog>
    </>
  );
}

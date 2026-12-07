"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import styles from "@/theme/features/orders/components/PaymentCheckoutButton.module.css";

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

export default function PaymentCheckoutButton({
  orderNumber,
  amount,
  className,
}: Props) {
  const router = useRouter();
  const isDevelopment = process.env.NODE_ENV === "development";
  const [dialogOpen, setDialogOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogTitleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const paymentFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (dialogOpen && !dialog.open) dialog.showModal();
    if (!dialogOpen && dialog.open) dialog.close();
  }, [dialogOpen]);

  async function simulatePayment() {
    if (processing) return;

    setProcessing(true);
    setError(null);
    try {
      const response = await fetch("/api/payments/development/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          amountCents: Math.round(amount * 100),
        }),
      });
      const result = (await response.json()) as {
        error?: unknown;
        alreadyPaid?: unknown;
        transactionId?: unknown;
      };
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "The development payment could not be completed.",
        );
      }
      if (result.alreadyPaid !== true && typeof result.transactionId !== "string") {
        throw new Error("The development checkout returned an invalid confirmation.");
      }
      setProcessing(false);
      setDialogOpen(false);
      router.push("/payment-success");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The development payment could not be completed.",
      );
      setProcessing(false);
    }
  }

  function handlePaymentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const cardholder = String(formData.get("cardholder") ?? "").trim();
    const cardNumber = String(formData.get("cardNumber") ?? "").replace(/\s/g, "");
    const expiry = String(formData.get("expiry") ?? "");
    const cvc = String(formData.get("cvc") ?? "");

    if (cardholder.length < 2) {
      setError("Enter the cardholder name shown on the test card.");
      return;
    }
    if (cardNumber !== "4242424242424242") {
      setError("For this simulator, use the test card number 4242 4242 4242 4242.");
      return;
    }
    if (cvc !== "123") {
      setError("For this simulator, use the test CVC 123.");
      return;
    }

    const expiryParts = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
    if (!expiryParts) {
      setError("Enter the test card expiry in MM/YY format.");
      return;
    }
    const expiryMonthEnd = new Date(
      2000 + Number(expiryParts[2]),
      Number(expiryParts[1]),
      0,
    );
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (expiryMonthEnd < today) {
      setError("The test card expiry date must be in the future.");
      return;
    }

    setError(null);
    paymentFormRef.current?.reset();
    void simulatePayment();
  }

  if (!isDevelopment) {
    return (
      <>
        <button
          className={className}
          type="button"
          onClick={() => setDialogOpen(true)}
          aria-haspopup="dialog"
        >
          Test card payment
        </button>
        <dialog
          ref={dialogRef}
          className={styles.dialog}
          aria-labelledby={dialogTitleId}
          onClose={() => setDialogOpen(false)}
        >
          <div className={styles.dialogHeader}>
            <div>
              <p className={styles.eyebrow}>Payment testing</p>
              <h2 id={dialogTitleId}>Test payment way</h2>
            </div>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="Close test payment information"
              onClick={() => setDialogOpen(false)}
            >
              ×
            </button>
          </div>
          <div className={styles.dialogBody}>
            <p className={styles.testIntro}>
              Live card payments are not enabled yet. Use this test card only in
              the local development website.
            </p>
            <dl className={styles.testDetails}>
              <div>
                <dt>Card number</dt>
                <dd>4242 4242 4242 4242</dd>
              </div>
              <div>
                <dt>Expiry date</dt>
                <dd>Any future date, for example 12/30</dd>
              </div>
              <div>
                <dt>Security code</dt>
                <dd>123</dd>
              </div>
              <div>
                <dt>Cardholder name</dt>
                <dd>Test Customer</dd>
              </div>
            </dl>
            <p className={styles.testWarning}>
              No real money will be charged. Do not enter real card details.
            </p>
          </div>
        </dialog>
      </>
    );
  }

  return (
    <>
      <button
        className={className}
        type="button"
        onClick={() => {
          setError(null);
          setDialogOpen(true);
        }}
        aria-haspopup="dialog"
      >
        Pay {formatPrice(amount)} by card
      </button>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={dialogTitleId}
        onClose={() => {
          setDialogOpen(false);
          paymentFormRef.current?.reset();
          setError(null);
        }}
      >
        <div className={styles.dialogHeader}>
          <div>
            <p className={styles.eyebrow}>Cream North checkout</p>
            <h2 id={dialogTitleId}>Review your payment</h2>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close payment options"
            onClick={() => setDialogOpen(false)}
            disabled={processing}
          >
            ×
          </button>
        </div>
        <div className={styles.dialogBody}>
          <form
            ref={paymentFormRef}
            className={styles.checkoutForm}
            onSubmit={handlePaymentSubmit}
          >
            <label className={styles.field}>
              <span>Cardholder name</span>
              <input
                name="cardholder"
                type="text"
                autoComplete="off"
                maxLength={60}
                placeholder="Test Customer"
                required
                disabled={processing}
              />
            </label>
            <label className={styles.field}>
              <span>Card number</span>
              <input
                name="cardNumber"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={19}
                placeholder="4242 4242 4242 4242"
                required
                disabled={processing}
              />
              <small>Use the simulator card number 4242 4242 4242 4242.</small>
            </label>
            <div className={styles.cardFields}>
              <label className={styles.field}>
                <span>Expiry date</span>
                <input
                  name="expiry"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={5}
                  placeholder="12/30"
                  pattern="(0[1-9]|1[0-2])/[0-9]{2}"
                  required
                  disabled={processing}
                />
              </label>
              <label className={styles.field}>
                <span>Security code</span>
                <input
                  name="cvc"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={3}
                  placeholder="123"
                  pattern="[0-9]{3}"
                  required
                  disabled={processing}
                />
              </label>
            </div>

            <dl className={styles.summary}>
              <div>
                <dt>Order</dt>
                <dd>{orderNumber}</dd>
              </div>
              <div className={styles.total}>
                <dt>Total</dt>
                <dd>{formatPrice(amount)}</dd>
              </div>
            </dl>

            {error && <p className={styles.error} role="alert">{error}</p>}
            <button
              className={styles.payButton}
              type="submit"
              disabled={processing}
            >
              {processing ? "Processing test payment…" : `Pay ${formatPrice(amount)} · Test`}
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}

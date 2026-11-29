"use client";

import { useRef, useState } from "react";
import styles from "@/features/orders/components/YocoCheckoutButton.module.css";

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
  const attemptId = useRef<string | null>(null);

  async function startCheckout() {
    if (starting) return;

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

      window.location.assign(checkoutUrl.toString());
    } catch (cause) {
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
        onClick={() => void startCheckout()}
        disabled={starting}
      >
        {starting
          ? "Connecting to Yoco…"
          : `Pay ${formatPrice(amount)} securely with Yoco`}
      </button>
    </>
  );
}

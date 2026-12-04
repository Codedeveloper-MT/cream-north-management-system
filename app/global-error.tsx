"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          display: "grid",
          minHeight: "100vh",
          placeItems: "center",
          margin: 0,
          padding: "1rem",
          background: "#faf8f3",
          color: "#1c1917",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <main
          style={{
            width: "min(100%, 34rem)",
            padding: "2rem",
            border: "1px solid #e8e1d6",
            borderRadius: "1rem",
            background: "#fff",
            textAlign: "center",
          }}
        >
          <p style={{ margin: "0 0 0.5rem", color: "#a16207", fontWeight: 700 }}>
            Cream North
          </p>
          <h1 style={{ margin: "0 0 0.75rem", fontFamily: "Georgia, serif" }}>
            Something went wrong
          </h1>
          <p style={{ color: "#57534e", lineHeight: 1.6 }}>
            We couldn&apos;t load the application. Please try again.
          </p>
          <button
            type="button"
            onClick={retry}
            style={{
              minHeight: "2.75rem",
              padding: "0.65rem 1rem",
              border: 0,
              borderRadius: "0.5rem",
              background: "#eab83c",
              color: "#1c1917",
              font: "inherit",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          <p style={{ margin: "1rem 0 0", fontSize: "0.9rem" }}>
            <button
              type="button"
              onClick={() => router.push("/")}
              style={{
                padding: 0,
                border: 0,
                background: "transparent",
                color: "#7c4a03",
                font: "inherit",
                fontWeight: 650,
                textDecoration: "underline",
                cursor: "pointer",
              }}
            >
              Return to the home page
            </button>
          </p>
        </main>
      </body>
    </html>
  );
}

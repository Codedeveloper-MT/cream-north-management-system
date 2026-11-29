"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AuthCard, FormAlert, linkClass } from "@/features/auth/components/AuthParts";
import { useAuth } from "@/features/auth/components/AuthProvider";

export default function AuthRequired({
  children,
  nextPath,
}: {
  children: ReactNode;
  nextPath: string;
}) {
  const { status, error } = useAuth();

  if (status === "checking") return <p role="status">Checking your sign-in…</p>;
  if (status === "authenticated") return children;

  return (
    <AuthCard
      title="Sign in required"
      description="Please sign in to continue."
      footer={
        <Link
          href={`/my-account?next=${encodeURIComponent(nextPath)}`}
          className={linkClass}
        >
          Sign in to continue
        </Link>
      }
    >
      {status === "error" && error && <FormAlert tone="error">{error}</FormAlert>}
    </AuthCard>
  );
}

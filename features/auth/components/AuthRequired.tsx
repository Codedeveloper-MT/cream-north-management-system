"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthCard, FormAlert, linkClass } from "@/features/auth/components/AuthParts";
import { useAuth } from "@/features/auth/components/AuthProvider";

export default function AuthRequired({
  children,
  nextPath,
}: {
  children: ReactNode;
  nextPath: string;
}) {
  const router = useRouter();
  const { status, error } = useAuth();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/my-account?next=${encodeURIComponent(nextPath)}`);
    }
  }, [nextPath, router, status]);

  if (status === "checking") return <p role="status">Checking your sign-in…</p>;
  if (status === "authenticated") return children;
  if (status === "unauthenticated") {
    return <p role="status">Taking you to sign in…</p>;
  }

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

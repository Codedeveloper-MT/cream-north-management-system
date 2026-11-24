"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { isStaffLoggedIn } from "@/lib/auth";

type AccessState = {
  pathname: string;
  status: "checking" | "allowed" | "denied" | "error";
  error?: string;
};

export function StaffAccessGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [access, setAccess] = useState<AccessState>({
    pathname: "",
    status: "checking",
  });

  useEffect(() => {
    if (pathname === "/management") return;

    let active = true;

    void isStaffLoggedIn()
      .then((isStaff) => {
        if (!active) return;
        setAccess({
          pathname,
          status: isStaff ? "allowed" : "denied",
        });
        if (!isStaff) router.replace("/management");
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setAccess({
          pathname,
          status: "error",
          error: cause instanceof Error ? cause.message : "Unable to verify staff access.",
        });
      });

    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (pathname === "/management") return children;
  if (access.pathname !== pathname || access.status === "checking") {
    return <p role="status">Checking staff access…</p>;
  }
  if (access.status === "error") {
    return (
      <p role="alert">
        {access.error} <Link href="/management">Return to staff sign in</Link>
      </p>
    );
  }
  if (access.status === "denied") {
    return <p role="status">Redirecting to staff sign in…</p>;
  }

  return children;
}

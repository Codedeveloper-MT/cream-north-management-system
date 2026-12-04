"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isStaffLoggedIn } from "@/features/auth/services/auth";

const STAFF_LOGIN_PATH = "/management/manangement-system";
const STAFF_LANDING_PATH = "/management";

type GuardState = {
  pathname: string | null;
  status: "checking" | "allowed" | "redirecting" | "error";
  error?: string;
};

export default function StaffRouteGuard({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [guard, setGuard] = useState<GuardState>({
    pathname: null,
    status: "checking",
  });

  useEffect(() => {
    if (pathname === STAFF_LOGIN_PATH || pathname === STAFF_LANDING_PATH) return;

    let active = true;

    void isStaffLoggedIn()
      .then((isStaff) => {
        if (!active) return;
        if (isStaff) {
          setGuard({ pathname, status: "allowed" });
          return;
        }

        setGuard({ pathname, status: "redirecting" });
        router.replace(STAFF_LOGIN_PATH);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setGuard({
          pathname,
          status: "error",
          error:
            cause instanceof Error
              ? cause.message
              : "Unable to verify staff access.",
        });
      });

    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (pathname === STAFF_LOGIN_PATH || pathname === STAFF_LANDING_PATH) {
    return children;
  }

  const status =
    guard.pathname === pathname ? guard.status : "checking";

  if (status === "checking") {
    return <p role="status">Checking staff access…</p>;
  }
  if (status === "redirecting") {
    return <p role="status">Redirecting to staff sign in…</p>;
  }
  if (status === "error") {
    return <p role="alert">{guard.error}</p>;
  }

  return children;
}

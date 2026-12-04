"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ManagementNav } from "@/components/layout/ManagementNav";
import { ManagementFooter } from "@/components/layout/ManagementFooter";
import Sidebar from "@/components/layout/Sidebar";
import styles from "@/theme/components/layout/management.module.css";
import StaffRouteGuard from "@/features/auth/components/StaffRouteGuard";

const STAFF_ENTRY_PATHS = new Set([
  "/management",
  "/management/manangement-system",
]);

export default function ManagementLayoutFrame({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();

  if (pathname && STAFF_ENTRY_PATHS.has(pathname)) {
    return <StaffRouteGuard>{children}</StaffRouteGuard>;
  }

  return (
    <StaffRouteGuard>
      <div className={styles.shell}>
        <a href="#management-content" className={styles.skip}>
          Skip to content
        </a>

        <header className={styles.header}>
          <div className={styles.headerInner}>
            <Link href="/management" className={styles.brand}>
              Cream North
              <span className={styles.badge}>Staff</span>
            </Link>
            <ManagementNav />
          </div>
        </header>

        <div className={styles.workspace}>
          <Sidebar />
          <main id="management-content" className={styles.main}>
            {children}
          </main>
        </div>

        <ManagementFooter />
      </div>
    </StaffRouteGuard>
  );
}

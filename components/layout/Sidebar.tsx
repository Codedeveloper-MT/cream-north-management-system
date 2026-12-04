"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { signOutCurrentUser } from "@/features/auth/services/auth";
import styles from "@/components/layout/management.module.css";

export type SidebarIcon = "dashboard" | "create" | "orders" | "products" | "sales" | "logout";

export interface SidebarItem {
  key: string;
  label: string;
  icon: SidebarIcon;
  href: string;
}

const icons: Record<SidebarIcon, ReactNode> = {
  dashboard: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 10h16M4 15h16M10 4v16M15 4v16" />
    </svg>
  ),
  create: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  orders: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 9h8M8 12h8M8 15h8" />
    </svg>
  ),
  products: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M12 4l8 8-8 8-8-8z" />
    </svg>
  ),
  sales: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19V5M4 19h16M8 15l4-4 3 2 5-6" />
    </svg>
  ),
  logout: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 17l5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
    </svg>
  ),
};

const items: SidebarItem[] = [
  { key: "dashboard", label: "Dashboard", icon: "dashboard", href: "/management/dashboard" },
  { key: "menu", label: "Menu", icon: "products", href: "/management/uploading-menu" },
  { key: "orders", label: "Orders", icon: "orders", href: "/management/customer-orders" },
  { key: "new-order", label: "Create order", icon: "create", href: "/management/new-order" },
  { key: "bookings", label: "Bookings", icon: "orders", href: "/management/bookings" },
  { key: "sales", label: "Sales", icon: "sales", href: "/management/sales-summary" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  if (
    pathname === "/management" ||
    pathname === "/management/manangement-system" ||
    !pathname.startsWith("/management/")
  ) {
    return null;
  }

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOutCurrentUser();
      router.replace("/management/manangement-system");
      router.refresh();
    } catch (cause) {
      setSignOutError(
        cause instanceof Error ? cause.message : "Unable to sign out. Try again."
      );
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <>
      <style>{css}</style>
      <aside className={styles.dashboardSidebar} aria-label="Staff portal">
        <p className={styles.dashboardSidebarLabel}>Staff portal</p>
        <h2 className={styles.dashboardSidebarTitle}>Management</h2>
        <nav className="sb" aria-label="Management navigation">
          {items.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`sb-item${isActive ? " is-active" : ""}`}
                aria-current={isActive ? "page" : undefined}
              >
                <span className="sb-icon">{icons[item.icon]}</span>
                <span className="sb-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          className="sb-item sb-logout"
          onClick={handleSignOut}
          disabled={signingOut}
        >
          <span className="sb-icon">{icons.logout}</span>
          <span className="sb-label">{signingOut ? "Signing out…" : "Log out"}</span>
        </button>
        {signOutError && (
          <p className="sb-error" role="alert">
            {signOutError}
          </p>
        )}
      </aside>
    </>
  );
}

const css = `
.sb {
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0;
  font-family: inherit;
}
.sb-item {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px 16px;
  border-radius: 999px;
  background: transparent;
  color: #44403c;
  font: inherit;
  font-size: 15px;
  font-weight: 500;
  text-align: left;
  text-decoration: none;
  border: 0;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}
.sb-item:hover { background: #fef3c7; color: #44403c; }
.sb-item:focus-visible { outline: 2px solid #d97706; outline-offset: 2px; }

.sb-item.is-active {
  background: #d97706;
  color: #fff;
  font-weight: 600;
}

.sb-logout { margin-top: 12px; }
.sb-item:disabled { cursor: wait; opacity: 0.65; }
.sb-error { margin: 8px 12px 0; color: #a12a2a; font-size: 13px; }

.sb-icon { display: grid; place-items: center; width: 20px; flex: none; }
.sb-label { flex: 1; }

@media (prefers-reduced-motion: reduce) {
  .sb-item { transition: none; }
}

@media (max-width: 700px) {
  .sb {
    width: 100%;
    flex-direction: row;
    overflow-x: auto;
  }
  .sb-item {
    width: auto;
    flex: none;
    padding: 12px;
  }
}
`;
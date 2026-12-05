"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import styles from "@/theme/components/layout/NavBar.module.css";
import { useAuth } from "@/features/auth/components/AuthProvider";

const publicLinks = [
  { href: "/menu", label: "Menu" },
  { href: "/track-order", label: "Track Orders" },
  { href: "/booking", label: "Bookings" },
  { href: "/my-account", label: "My Account" },
];

const authenticatedLinks = [
  ...publicLinks.filter(({ href }) => href !== "/my-account"),
  { href: "/order", label: "My Orders" },
  { href: "/my-bookings", label: "My Bookings" },
  { href: "/profile", label: "My Profile" },
];

export default function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { status, signOut } = useAuth();
  const authenticated = status === "authenticated";
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const links = authenticated ? authenticatedLinks : publicLinks;

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      setOpen(false);
      router.replace("/");
      router.refresh();
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : "Unable to sign out. Try again.",
      );
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className={`${styles.header} ${authenticated ? styles.appHeader : ""}`}>
      <nav className={styles.nav}>
        <Link href={authenticated ? "/menu" : "/"} className={styles.brand}>
          <Image
            src="/images/logo2.jpg"
            alt="Cream North logo"
            width={40}
            height={40}
            className={styles.logo}
            priority
          />
          <span className={styles.brandText}>
            CREAM <span className={styles.accent}>NORTH</span>
          </span>
          {authenticated && <span className={styles.appBadge}>Customer App</span>}
        </Link>

        <ul className={`${styles.links} ${open ? styles.open : ""}`}>
          {links.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={() => setOpen(false)}
                className={`${styles.link} ${
                  pathname === href ? styles.active : ""
                }`}
                aria-current={pathname === href ? "page" : undefined}
              >
                {label}
              </Link>
            </li>
          ))}
          {authenticated && (
            <li>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className={`${styles.link} ${styles.logout}`}
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </li>
          )}
        </ul>

        <button
          type="button"
          className={styles.toggle}
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? "✕" : "☰"}
        </button>
      </nav>
      {signOutError && <p role="alert">{signOutError}</p>}
    </header>
  );
}
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import styles from "./NavBar.module.css";

const links = [
  { href: "/menu", label: "Menu" },
  { href: "/track-order", label: "Track Orders" },
  { href: "/cart", label: "My Cart" },
  { href: "/booking", label: "Bookings" },
  { href: "/my-account", label: "My Account" },
];

export default function NavBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className={styles.header}>
      <nav className={styles.nav}>
        <Link href="/" className={styles.brand}>
          <Image
            src="/images/logo2.jpg"
            alt="Cream North logo"
            width={120}
            height={40}
            className={styles.logo}
            priority
          />
          <span className={styles.brandText}>
            CREAM <span className={styles.accent}>NORTH</span>
          </span>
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
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <button
          className={styles.toggle}
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? "✕" : "☰"}
        </button>
      </nav>
    </header>
  );
}
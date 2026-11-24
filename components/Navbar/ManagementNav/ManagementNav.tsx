"use client";

import Link from "next/link";
import styles from "@/app/management/management.module.css";


export function ManagementNav() {
  return (
    <nav aria-label="Management" className={styles.nav}>
      <span className={styles.navDivider} aria-hidden="true" />
      <Link href="/" className={styles.navLink}>
        Back to site
      </Link>
    </nav>
  );
}
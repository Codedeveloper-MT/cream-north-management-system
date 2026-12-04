"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "@/theme/components/layout/management.module.css";


export function ManagementNav() {
  const pathname = usePathname();

  if (pathname !== "/management/manangement-system") return null;

  return (
    <nav aria-label="Management" className={styles.nav}>
      <span className={styles.navDivider} aria-hidden="true" />
      <Link href="/" className={styles.navLink}>
        Back to site
      </Link>
    </nav>
  );
}
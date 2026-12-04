import type { ReactNode } from "react";
import Link from "next/link";
import { ManagementNav } from "@/components/layout/ManagementNav";
import { ManagementFooter } from "@/components/layout/ManagementFooter";
import Sidebar from "@/components/layout/Sidebar";
import styles from "@/components/layout/management.module.css";

export const metadata = {
  title: "Management · Cream North",
};

export default function ManagementLayout({ children }: { children: ReactNode }) {
  return (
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
  );
}
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "../management.module.css";

const sections = [
  {
    href: "/management/uploading-menu",
    title: "Menu",
    description: "Manage the items shown to customers.",
  },
  {
    href: "/management/customer-orders",
    title: "Orders",
    description: "Review and manage customer orders.",
  },
  {
    href: "/management/bookings",
    title: "Bookings",
    description: "Review event booking requests submitted by customers.",
  },
  {
    href: "/management/sales-summary",
    title: "Sales",
    description: "View sales reporting when order data is available.",
  },
];

export default function ManagementDashboardPage() {
  const [showLoginSuccess, setShowLoginSuccess] = useState(false);

  useEffect(() => {
    let hideTimeout: number | undefined;
    const showTimeout = window.setTimeout(() => {
      if (window.sessionStorage.getItem("staff-login-success") !== "true") return;

      window.sessionStorage.removeItem("staff-login-success");
      setShowLoginSuccess(true);

      hideTimeout = window.setTimeout(() => setShowLoginSuccess(false), 5000);
    }, 0);

    return () => {
      window.clearTimeout(showTimeout);
      if (hideTimeout !== undefined) window.clearTimeout(hideTimeout);
    };
  }, []);

  return (
    <section>
      {showLoginSuccess && (
        <p className={styles.successToast} role="status" aria-live="polite">
          Staff signed in successfully.
        </p>
      )}
      <p className={styles.eyebrow}>Staff portal</p>
      <h1 className={styles.pageTitle}>Management overview</h1>
      <p className={styles.lead}>Choose a management area to continue.</p>

      {sections.map(({ href, title, description }) => (
        <div className={styles.panel} key={href}>
          <h2 className={styles.panelTitle}>{title}</h2>
          <p className={styles.panelText}>{description}</p>
          <Link className={styles.navLink} href={href}>
            Open {title.toLowerCase()}
          </Link>
        </div>
      ))}
    </section>
  );
}

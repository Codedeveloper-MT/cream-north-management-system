"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/components/AuthProvider";
import styles from "@/theme/components/layout/Breadcrumb.module.css";

// optional: custom names for specific URL segments
const labels: Record<string, string> = {
  "track-order": "Track Orders",
  role: "User",
};

function formatLabel(segment: string) {
  const decoded = decodeURIComponent(segment);
  if (labels[decoded]) return labels[decoded];
  return decoded
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function Breadcrumb() {
  const pathname = usePathname();
  const { status } = useAuth();
  const homeHref = status === "authenticated" ? "/menu" : "/";
  const homeLabel = status === "authenticated" ? "Customer App" : "Home";
  const segments = pathname.split("/").filter(Boolean);

  // no breadcrumb on the home page
  if (segments.length === 0) return null;

  const crumbs = segments.map((segment, i) => ({
    label: formatLabel(segment),
    href: "/" + segments.slice(0, i + 1).join("/"),
  }));

  return (
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <ol className={styles.list}>
        <li className={styles.item}>
          <Link href={homeHref} className={styles.link}>
            {homeLabel}
          </Link>
        </li>

        {crumbs.map((crumb, i) => {
          const isLast = i === crumbs.length - 1;
          return (
            <li key={crumb.href} className={styles.item}>
              <span className={styles.separator} aria-hidden="true">
                /
              </span>
              {isLast ? (
                <span className={styles.current} aria-current="page">
                  {crumb.label}
                </span>
              ) : (
                <Link href={crumb.href} className={styles.link}>
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}


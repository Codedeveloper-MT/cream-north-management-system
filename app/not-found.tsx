import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/theme/app/not-found.module.css";

export const metadata: Metadata = {
  title: "Page not found | Cream North",
  description: "The page you are looking for could not be found.",
};

export default function NotFound() {
  return (
    <div className={styles.page}>
      <section className={styles.card} aria-labelledby="not-found-title">
        <div className={styles.art} aria-hidden="true">
          <span className={styles.orbit} />
          <span className={styles.errorCode}>404</span>
          <span className={styles.artLabel}>PAGE NOT FOUND</span>
        </div>

        <div className={styles.content}>
          <p className={styles.eyebrow}>Looks like a wrong turn</p>
          <h1 id="not-found-title">We can&apos;t find that page.</h1>
          <p className={styles.message}>
            The page may have moved, or the address might be incorrect. Let&apos;s
            get you back to something delicious.
          </p>
          <div className={styles.actions}>
            <Link href="/" className={styles.homeLink}>
              Back to home
            </Link>
            <Link href="/menu" className={styles.menuLink}>
              Explore the menu <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

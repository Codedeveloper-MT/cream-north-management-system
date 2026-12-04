import Link from "next/link";
import styles from "@/theme/components/layout/Footer.module.css";
import CurrentYear from "@/components/common/CurrentYear";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.topRow}>
        <span className={styles.brandText}>
          CREAM <span className={styles.accent}>NORTH</span>
        </span>
        <p className={styles.tagline}>The Kasi Ice Cream</p>
      </div>

      <div className={styles.bottomRow}>
        <p className={styles.copyright}>
          © <CurrentYear /> Cream North. All rights reserved.
        </p>
        <Link href="/management" className={styles.staffLink}>
          Staff Portal
        </Link>
      </div>
    </footer>
  );
}

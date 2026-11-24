import Link from "next/link";
import styles from "@/app/management/management.module.css";
import CurrentYear from "@/components/Footer/CurrentYear";

export function ManagementFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <p style={{ margin: 0 }}>
          © <CurrentYear /> Cream North · Staff Portal
        </p>
        <div className={styles.footerLinks}>
         <p>Cream North</p>
        </div>
      </div>
    </footer>
  );
}
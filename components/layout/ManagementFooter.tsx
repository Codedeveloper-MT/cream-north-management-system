import styles from "@/theme/components/layout/management.module.css";
import CurrentYear from "@/components/common/CurrentYear";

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
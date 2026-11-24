import styles from "../management.module.css";

export default function SalesSummaryPage() {
  return (
    <section>
      <p className={styles.eyebrow}>Management</p>
      <h1 className={styles.pageTitle}>Sales summary</h1>
      <p className={styles.lead}>
        Sales reporting will be available when order storage is connected.
      </p>
      <div className={styles.panel}>
        <p className={styles.notice}>
          There is no sales data to report yet.
        </p>
      </div>
    </section>
  );
}
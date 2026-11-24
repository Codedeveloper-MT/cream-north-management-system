import styles from "../management.module.css";

export default function CustomerOrdersPage() {
  return (
    <section>
      <p className={styles.eyebrow}>Management</p>
      <h1 className={styles.pageTitle}>Customer orders</h1>
      <p className={styles.lead}>
        Order management will be available when the backend is connected.
      </p>
      <div className={styles.panel}>
        <p className={styles.notice}>
          Orders are not yet stored or managed in this application.
        </p>
      </div>
    </section>
  );
}
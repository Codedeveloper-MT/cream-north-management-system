import Link from "next/link";
import styles from "./menu.module.css";

export default function MenuPage() {
  return (
    <section className={styles.page} aria-labelledby="menu-title">
      <div className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Cream North favourites</p>
          <h1 id="menu-title">Our menu</h1>
          <p className={styles.description}>
            Menu items will appear here after management adds them.
          </p>
        </div>
        <Link href="/cart" className={styles.cartLink}>
          View basket
        </Link>
      </div>

      <div className={styles.empty}>
        <h2>The menu is being updated</h2>
        <p>Please check back soon to see what&apos;s available.</p>
      </div>
    </section>
  );
}

import Link from "next/link";
import StorefrontMenu from "@/features/menu/components/StorefrontMenu";
import styles from "./menu.module.css";

export default function MenuPage() {
  return (
    <section className={styles.page} aria-labelledby="menu-title">
      <div className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Cream North favourites</p>
          <h1 id="menu-title">Our menu</h1>
          <p className={styles.description}>
            Browse our available menu items and add your favourites to the basket.
          </p>
        </div>
        <Link href="/cart" className={styles.cartLink}>
          View basket
        </Link>
      </div>

      <StorefrontMenu />
    </section>
  );
}

import Link from "next/link";
import Slideshow from "@/features/home/components/Slideshow";
import styles from "@/features/home/components/Welcomepage.module.css";

export default function Welcomepage() {
  return (
    <main className={styles.hero}>
      <div className={styles.content}>
        <h1 className={styles.title}>
          Choose your favourites, place your order and track it until it is
          ready for collection.
        </h1>
        <Link href="/place-order" className={styles.cta}>
          Place an order
        </Link>
    
      </div>

      <div className={styles.slideshowWrap}>
        <Slideshow />
      </div>
    </main>
  );
}
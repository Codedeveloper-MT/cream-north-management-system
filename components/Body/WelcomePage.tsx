import Link from "next/link";
import Slideshow from "../Sideshow/slideshow";
import styles from "./Welcomepage.module.css";

export default function Welcomepage() {
  return (
    <main className={styles.hero}>
      <div className={styles.content}>
     <p className={styles.badge}>
          Esikhawini-KwaZulu Natal, Mon – Sat · 08:00 – 18:00 · Esikhawini J1 Umgakla Street
        </p>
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
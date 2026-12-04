import Link from "next/link";
import Slideshow from "@/features/home/components/Slideshow";
import styles from "@/theme/features/home/components/Welcomepage.module.css";

export default function Welcomepage() {
  return (
    <section className={styles.hero} aria-labelledby="welcome-title">
      <div className={styles.content}>
        <p className={styles.badge}>Order ahead, enjoy every bite</p>
        <h1 id="welcome-title" className={styles.title}>
          Your next favourite treat is waiting.
        </h1>
        <p className={styles.subtitle}>
          Explore the menu, add your favourites to the cart, and choose
          collection or delivery when you check out.
        </p>
        <div className={styles.actions}>
          <Link href="/menu" className={styles.cta}>
            Browse the menu
          </Link>
          <Link href="/track-order" className={styles.secondaryCta}>
            Track an order
          </Link>
        </div>
      </div>

      <div className={styles.slideshowWrap}>
        <Slideshow />
      </div>
    </section>
  );
}
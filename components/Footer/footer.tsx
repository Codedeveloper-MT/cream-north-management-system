import Link from "next/link";
import styles from "./Footer.module.css";
import CurrentYear from "./CurrentYear";

const links = [
  { href: "/menu", label: "Menu" },
  { href: "/track-order", label: "Track Orders" },
  { href: "/role", label: "User" },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>


      <div className={styles.bottom}>
            <span className={styles.brandText}>
            CREAM <span className={styles.accent}>NORTH</span>
          </span>
          <p className={styles.tagline}>
            The Kasi Ice Cream
          </p>
            <ul className={styles.list}>
            <li>079 477 4962</li>
          </ul>
        <p>
          © <CurrentYear /> Cream North. All rights reserved.
        </p>
      
      </div>
    </footer>
  );
}
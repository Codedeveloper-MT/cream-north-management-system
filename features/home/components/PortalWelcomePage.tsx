import Image from "next/image";
import Link from "next/link";
import styles from "@/theme/features/home/components/PortalWelcomePage.module.css";
import Slideshow from "@/features/home/components/Slideshow";

export function PortalWelcomePage() {
  return (
    <main className={styles.page}>
      <div className={styles.intro}>
          <Link href="/management/manangement-system" aria-label="Open the management system">
          <Image
            src="/images/logo2.jpg"
            alt="Cream North"
            width={244}
            height={244}
            priority
            className={styles.logo}
          />
        </Link>
      </div>
      <Slideshow />
    </main>
  );
}
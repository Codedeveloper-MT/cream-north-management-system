"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import styles from "@/theme/features/home/components/Slideshow.module.css";

import img1 from "@/public/images/image1.jpg";
import img2 from "@/public/images/image2.jpg";
import img3 from "@/public/images/image3.jpg";
import img4 from "@/public/images/image4.jpg";
import img5 from "@/public/images/image5.jpg";
import img6 from "@/public/images/image6.jpg";
import img7 from "@/public/images/image7.jpg";
import img8 from "@/public/images/image8.jpg";
import img9 from "@/public/images/image9.jpg";
import img10 from "@/public/images/image10.jpg";

const images = [
  { image: img1, alt: "Slide 1" },
  { image: img2, alt: "Slide 2" },
  { image: img3, alt: "Slide 3" },
  { image: img4, alt: "Slide 4" },
  { image: img5, alt: "Slide 5" },
  { image: img6, alt: "Slide 6" },
  { image: img7, alt: "Slide 7" },
  { image: img8, alt: "Slide 8" },
  { image: img9, alt: "Slide 9" },
  { image: img10, alt: "Slide 10" },
];

export default function ImageSlideShow() {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setCurrentImageIndex((currentImageIndex + 1) % images.length);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [currentImageIndex]);

  return (
    <div className={styles.container}>
      {images.map((item, index) => (
          <div
          key={index}
          aria-hidden={index !== currentImageIndex}
          className={`${styles.slide} ${
            index === currentImageIndex ? styles.active : ""
          }`}
        >
          <Image
            src={item.image}
            alt={item.alt}
            fill
            sizes="(max-width: 960px) 100vw, 960px"
            priority={index === 0}
            loading={index === 0 ? "eager" : "lazy"}
            className={styles.slideImage}
          />
        </div>
      ))}

      <div className={styles.overlay} />

      <div className={styles.text}>
        <h2 className={styles.title}>CREAM NORTH</h2>
        <p className={styles.tagline}>Every craving. One spot.</p>
      </div>

      <div className={styles.dots}>
        {images.map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => setCurrentImageIndex(index)}
            aria-label={`Show image ${index + 1}`}
            className={`${styles.dot} ${
              index === currentImageIndex ? styles.dotActive : ""
            }`}
          />
        ))}
      </div>
    </div>
  );
}
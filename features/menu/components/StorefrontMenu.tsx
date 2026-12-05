"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  addToCart,
  getCartSnapshot,
  getServerCartSnapshot,
  subscribeToCart,
} from "@/features/cart/services/cart-storage";
import { createClient } from "@/lib/supabase/client";
import styles from "@/theme/features/menu/components/StorefrontMenu.module.css";

const TABLE = "menu_items";
const IMAGE_BUCKET = "menu-item";
const PRODUCT_PAGE_SIZE = 8;

type StoreProduct = {
  id: string;
  name: string;
  category: string | null;
  note: string | null;
  price: number;
  regular_price: number;
  is_on_sale: boolean;
  promotion_type: string | null;
  promotion_note: string | null;
  imageUrls: string[];
  imageUrl: string | null;
};

type MenuRow = Omit<StoreProduct, "imageUrls" | "imageUrl"> & {
  images: string[] | null;
};

type ProductGalleryState = {
  product: StoreProduct;
  activeIndex: number;
};

function getErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error) return cause.message;
  if (
    typeof cause === "object" &&
    cause !== null &&
    "message" in cause &&
    typeof cause.message === "string"
  ) {
    return cause.message;
  }
  return fallback;
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(price);
}

export default function StorefrontMenu() {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cartActionError, setCartActionError] = useState<string | null>(null);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [visibleProductCount, setVisibleProductCount] = useState(PRODUCT_PAGE_SIZE);
  const [gallery, setGallery] = useState<ProductGalleryState | null>(null);
  const galleryTriggerRef = useRef<HTMLButtonElement | null>(null);
  const galleryCloseRef = useRef<HTMLButtonElement | null>(null);
  const galleryDialogRef = useRef<HTMLElement | null>(null);
  const cart = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot
  );

  const changeGalleryImage = useCallback((direction: -1 | 1) => {
    setGallery((current) => {
      if (!current || current.product.imageUrls.length < 2) return current;
      const count = current.product.imageUrls.length;
      return {
        ...current,
        activeIndex: (current.activeIndex + direction + count) % count,
      };
    });
  }, []);

  useEffect(() => {
    let active = true;

    async function loadMenu() {
      try {
        const supabase = createClient();
        const { data, error: queryError } = await supabase
          .from(TABLE)
          .select("id,name,category,images,note,price,regular_price,is_on_sale,promotion_type,promotion_note")
          .eq("status", "approved")
          .eq("is_available", true)
          .order("category", { ascending: true })
          .order("name", { ascending: true });

        if (queryError) throw queryError;

        const rows = (data ?? []) as MenuRow[];
        const loadedProducts = rows.map((row) => {
          const imageUrls = (row.images ?? [])
            .filter((imagePath): imagePath is string => Boolean(imagePath))
            .map(
              (imagePath) =>
                supabase.storage
                  .from(IMAGE_BUCKET)
                  .getPublicUrl(imagePath).data.publicUrl,
            );
          return {
            ...row,
            price: Number(row.price),
            regular_price: Number(row.regular_price),
            imageUrls,
            imageUrl: imageUrls[0] ?? null,
          };
        });

        if (active) setProducts(loadedProducts);
      } catch (cause) {
        if (active) setError(getErrorMessage(cause, "Unable to load the menu."));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMenu();
    return () => {
      active = false;
    };
  }, []);

  const galleryProductId = gallery?.product.id;

  useEffect(() => {
    if (!galleryProductId) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setGallery(null);
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        changeGalleryImage(-1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        changeGalleryImage(1);
      }
      if (event.key === "Tab") {
        const buttons =
          galleryDialogRef.current?.querySelectorAll<HTMLButtonElement>(
            "button:not(:disabled)",
          );
        if (!buttons?.length) return;
        const firstButton = buttons[0];
        const lastButton = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === firstButton) {
          event.preventDefault();
          lastButton.focus();
        } else if (!event.shiftKey && document.activeElement === lastButton) {
          event.preventDefault();
          firstButton.focus();
        }
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    galleryCloseRef.current?.focus();
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (galleryTriggerRef.current?.isConnected) {
        galleryTriggerRef.current.focus();
      }
    };
  }, [changeGalleryImage, galleryProductId]);

  const handleAddToCart = (product: StoreProduct) => {
    try {
      addToCart({
        id: product.id,
        name: product.name,
        category: product.category,
        imageUrl: product.imageUrl,
        price: product.price,
        regularPrice: product.is_on_sale ? product.regular_price : product.price,
        isOnSale: product.is_on_sale,
      });
      setAddedProductId(product.id);
      setCartActionError(null);
    } catch (cause) {
      setCartActionError(
        getErrorMessage(cause, "Unable to add this product to your cart.")
      );
    }
  };

  const cartCount = cart.items.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cart.items.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );
  const categories = Array.from(
    new Set(
      products
        .map((product) => product.category?.trim())
        .filter((category): category is string => Boolean(category)),
    ),
  );
  const normalizedQuery = query.trim().toLowerCase();
  const visibleProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === null || product.category?.trim() === selectedCategory;
    const searchableText = [
      product.name,
      product.category ?? "",
      product.note ?? "",
      product.promotion_note ?? "",
    ]
      .join(" ")
      .toLowerCase();

    return matchesCategory && searchableText.includes(normalizedQuery);
  });
  const displayedProducts = visibleProducts.slice(0, visibleProductCount);

  if (loading) {
    return (
      <p className={styles.message} role="status">
        Loading menu…
      </p>
    );
  }

  if (error) {
    return (
      <p className={styles.error} role="alert">
        {error}
      </p>
    );
  }

  return (
    <>
      {(cart.error || cartActionError) && (
        <p className={styles.error} role="alert">
          {cartActionError ?? cart.error}{" "}
          <Link href="/cart" className={styles.errorLink}>
            Open cart
          </Link>
        </p>
      )}
      <section className={styles.cartSummary} aria-label="Your cart">
        <p aria-live="polite">
          {cartCount === 0
            ? "Your cart is empty."
            : `${cartCount} ${cartCount === 1 ? "item" : "items"} in your cart`}
        </p>
        <strong>{formatPrice(cartTotal)}</strong>
        <Link href="/cart" className={styles.viewCart}>
          View cart
        </Link>
      </section>
      {products.length === 0 ? (
        <div className={styles.empty}>
          <h2>The menu is being updated</h2>
          <p>Please check back soon to see what&apos;s available.</p>
        </div>
      ) : (
        <>
          <div className={styles.browseTools}>
            <label className={styles.searchField}>
              <span>Search the menu</span>
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleProductCount(PRODUCT_PAGE_SIZE);
                }}
                placeholder="Search by item or description"
              />
            </label>
            {categories.length > 0 && (
              <div className={styles.categoryFilters} role="group" aria-label="Filter by category">
                <span className={styles.filterLabel}>Category</span>
                <div className={styles.filterButtons}>
                  <button
                    type="button"
                    aria-pressed={selectedCategory === null}
                    className={selectedCategory === null ? styles.filterActive : styles.filter}
                    onClick={() => {
                      setSelectedCategory(null);
                      setVisibleProductCount(PRODUCT_PAGE_SIZE);
                    }}
                  >
                    All
                  </button>
                  {categories.map((category) => (
                    <button
                      type="button"
                      key={category}
                      aria-pressed={selectedCategory === category}
                      className={selectedCategory === category ? styles.filterActive : styles.filter}
                      onClick={() => {
                        setSelectedCategory(category);
                        setVisibleProductCount(PRODUCT_PAGE_SIZE);
                      }}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className={styles.resultCount} aria-live="polite">
              Showing {displayedProducts.length} of {visibleProducts.length} matching items
            </p>
          </div>

          {visibleProducts.length === 0 ? (
            <div className={styles.empty}>
              <h2>No menu items match</h2>
              <p>Try a different search or category.</p>
              <button
                type="button"
                className={styles.clearFilters}
                onClick={() => {
                  setQuery("");
                  setSelectedCategory(null);
                  setVisibleProductCount(PRODUCT_PAGE_SIZE);
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className={styles.grid}>
              {displayedProducts.map((product) => (
            <article className={styles.card} key={product.id}>
              <div className={styles.imageWrap}>
                {product.imageUrls.length > 0 ? (
                  <button
                    type="button"
                    className={styles.imageButton}
                    aria-label={`View ${product.imageUrls.length} photos of ${product.name}`}
                    onClick={(event) => {
                      galleryTriggerRef.current = event.currentTarget;
                      setGallery({ product, activeIndex: 0 });
                    }}
                  >
                    <Image
                      src={product.imageUrls[0]}
                      alt={product.name}
                      width={600}
                      height={420}
                      unoptimized
                      className={styles.image}
                    />
                    {product.imageUrls.length > 1 && (
                      <span className={styles.photoCount}>
                        {product.imageUrls.length} photos
                      </span>
                    )}
                  </button>
                ) : (
                  <div className={styles.imagePlaceholder} aria-hidden="true">
                    Cream North
                  </div>
                )}
                {product.is_on_sale && (
                  <span className={styles.saleBadge}>
                    {product.promotion_type ?? "Sale"}
                  </span>
                )}
              </div>
              <div className={styles.details}>
                {product.category && (
                  <p className={styles.category}>{product.category}</p>
                )}
                <h2 className={styles.productName}>{product.name}</h2>
                {product.note && <p className={styles.note}>{product.note}</p>}
                {product.is_on_sale && product.promotion_note && (
                  <p className={styles.promotionNote}>{product.promotion_note}</p>
                )}
                <div className={styles.prices} aria-label="Product price">
                  {product.is_on_sale && (
                    <del className={styles.regularPrice}>
                      {formatPrice(product.regular_price)}
                    </del>
                  )}
                  <strong className={product.is_on_sale ? styles.salePrice : styles.price}>
                    {formatPrice(product.price)}
                  </strong>
                </div>
                <button
                  type="button"
                  className={styles.addButton}
                  onClick={() => handleAddToCart(product)}
                >
                  {addedProductId === product.id ? "Added to cart" : "Add to cart"}
                </button>
              </div>
            </article>
          ))}
            </div>
          )}
          {visibleProducts.length > PRODUCT_PAGE_SIZE && (
            <div className={styles.paginationActions}>
              {displayedProducts.length < visibleProducts.length && (
                <button
                  type="button"
                  className={styles.viewMore}
                  onClick={() =>
                    setVisibleProductCount((count) =>
                      Math.min(count + PRODUCT_PAGE_SIZE, visibleProducts.length),
                    )
                  }
                >
                  View more items
                </button>
              )}
              {visibleProductCount > PRODUCT_PAGE_SIZE && (
                <button
                  type="button"
                  className={styles.viewLess}
                  onClick={() => setVisibleProductCount(PRODUCT_PAGE_SIZE)}
                >
                  View fewer items
                </button>
              )}
            </div>
          )}
        </>
      )}
      {gallery && (
        <div className={styles.galleryOverlay}>
          <section
            className={styles.galleryDialog}
            ref={galleryDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-gallery-title"
          >
            <header className={styles.galleryHeader}>
              <h2 id="product-gallery-title">{gallery.product.name}</h2>
              <button
                type="button"
                ref={galleryCloseRef}
                className={styles.galleryClose}
                aria-label="Close image gallery"
                onClick={() => setGallery(null)}
              >
                ×
              </button>
            </header>
            <div className={styles.galleryViewer}>
              {gallery.product.imageUrls.length > 1 && (
                <button
                  type="button"
                  className={styles.galleryNav}
                  aria-label="Show previous photo"
                  onClick={() => changeGalleryImage(-1)}
                >
                  ‹
                </button>
              )}
              <figure className={styles.galleryFigure}>
                <Image
                  src={gallery.product.imageUrls[gallery.activeIndex]}
                  alt={`${gallery.product.name}, photo ${gallery.activeIndex + 1}`}
                  width={1200}
                  height={900}
                  unoptimized
                  className={styles.galleryImage}
                />
                <figcaption className={styles.galleryCaption}>
                  Photo {gallery.activeIndex + 1} of {gallery.product.imageUrls.length}
                </figcaption>
              </figure>
              {gallery.product.imageUrls.length > 1 && (
                <button
                  type="button"
                  className={styles.galleryNav}
                  aria-label="Show next photo"
                  onClick={() => changeGalleryImage(1)}
                >
                  ›
                </button>
              )}
            </div>
            {gallery.product.imageUrls.length > 1 && (
              <div className={styles.galleryThumbnails} aria-label="Choose a photo">
                {gallery.product.imageUrls.map((imageUrl, index) => (
                  <button
                    key={`${imageUrl}-${index}`}
                    type="button"
                    className={`${styles.galleryThumbnail} ${
                      gallery.activeIndex === index
                        ? styles.galleryThumbnailActive
                        : ""
                    }`}
                    aria-label={`Show photo ${index + 1} of ${gallery.product.name}`}
                    aria-pressed={gallery.activeIndex === index}
                    onClick={() =>
                      setGallery((current) =>
                        current ? { ...current, activeIndex: index } : current
                      )
                    }
                  >
                    <Image
                      src={imageUrl}
                      alt=""
                      width={112}
                      height={78}
                      unoptimized
                    />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  addToCart,
  getCartSnapshot,
  getServerCartSnapshot,
  subscribeToCart,
} from "@/features/cart/services/cart-storage";
import { createClient } from "@/lib/supabase/client";
import styles from "@/features/menu/components/StorefrontMenu.module.css";

const TABLE = "menu_items";
const IMAGE_BUCKET = "menu-item";

type StoreProduct = {
  id: string;
  name: string;
  category: string | null;
  images: string[] | null;
  note: string | null;
  price: number;
  regular_price: number;
  is_on_sale: boolean;
  promotion_type: string | null;
  promotion_note: string | null;
  imageUrl: string | null;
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
  const cart = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot
  );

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

        const rows = (data ?? []) as Omit<StoreProduct, "imageUrl">[];
        const loadedProducts = rows.map((row) => {
          const imagePath = row.images?.[0];
          return {
            ...row,
            price: Number(row.price),
            regular_price: Number(row.regular_price),
            imageUrl: imagePath
              ? supabase.storage.from(IMAGE_BUCKET).getPublicUrl(imagePath).data.publicUrl
              : null,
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
                onChange={(event) => setQuery(event.target.value)}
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
                    onClick={() => setSelectedCategory(null)}
                  >
                    All
                  </button>
                  {categories.map((category) => (
                    <button
                      type="button"
                      key={category}
                      aria-pressed={selectedCategory === category}
                      className={selectedCategory === category ? styles.filterActive : styles.filter}
                      onClick={() => setSelectedCategory(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className={styles.resultCount} aria-live="polite">
              Showing {visibleProducts.length} of {products.length} items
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
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className={styles.grid}>
              {visibleProducts.map((product) => (
            <article className={styles.card} key={product.id}>
              <div className={styles.imageWrap}>
                {product.imageUrl ? (
                  <Image
                    src={product.imageUrl}
                    alt={product.name}
                    width={600}
                    height={420}
                    unoptimized
                    className={styles.image}
                  />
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
        </>
      )}
    </>
  );
}

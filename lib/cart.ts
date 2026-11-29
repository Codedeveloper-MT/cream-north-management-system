export type CartItem = {
  id: string;
  name: string;
  category: string | null;
  imageUrl: string | null;
  price: number;
  regularPrice: number;
  isOnSale: boolean;
  quantity: number;
};

const CART_STORAGE_KEY = "cream-north-cart";
const CART_UPDATED_EVENT = "cream-north-cart-updated";
const EMPTY_ITEMS: CartItem[] = [];

export type CartSnapshot = {
  items: CartItem[];
  error: string | null;
};

const EMPTY_SNAPSHOT: CartSnapshot = { items: EMPTY_ITEMS, error: null };
let cartSnapshot: CartSnapshot | null = null;

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    (typeof item.category === "string" || item.category === null) &&
    (typeof item.imageUrl === "string" || item.imageUrl === null) &&
    typeof item.price === "number" &&
    Number.isFinite(item.price) &&
    typeof item.regularPrice === "number" &&
    Number.isFinite(item.regularPrice) &&
    typeof item.isOnSale === "boolean" &&
    typeof item.quantity === "number" &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0
  );
}

export function readCart(): CartItem[] {
  const storedValue = window.localStorage.getItem(CART_STORAGE_KEY);
  if (storedValue === null) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(storedValue);
  } catch {
    throw new Error("Your saved basket could not be read. Clear it to start again.");
  }

  if (!Array.isArray(parsed) || !parsed.every(isCartItem)) {
    throw new Error("Your saved basket has invalid data. Clear it to start again.");
  }

  return parsed;
}

function readCartSnapshot(): CartSnapshot {
  try {
    return { items: readCart(), error: null };
  } catch (cause) {
    return {
      items: EMPTY_ITEMS,
      error:
        cause instanceof Error
          ? cause.message
          : "Unable to read your saved basket.",
    };
  }
}

export function getCartSnapshot(): CartSnapshot {
  if (cartSnapshot === null) cartSnapshot = readCartSnapshot();
  return cartSnapshot;
}

export function getServerCartSnapshot(): CartSnapshot {
  return EMPTY_SNAPSHOT;
}

function saveCart(items: CartItem[]): void {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  cartSnapshot = { items, error: null };
  window.dispatchEvent(new Event(CART_UPDATED_EVENT));
}

export function addToCart(item: Omit<CartItem, "quantity">): void {
  const items = readCart();
  const existing = items.find((cartItem) => cartItem.id === item.id);

  if (existing) {
    saveCart(
      items.map((cartItem) =>
        cartItem.id === item.id
          ? { ...item, quantity: cartItem.quantity + 1 }
          : cartItem
      )
    );
    return;
  }

  saveCart([...items, { ...item, quantity: 1 }]);
}

export function updateCartQuantity(id: string, quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Basket quantities must be at least one.");
  }
  saveCart(readCart().map((item) => (item.id === id ? { ...item, quantity } : item)));
}

export function removeFromCart(id: string): void {
  saveCart(readCart().filter((item) => item.id !== id));
}

export function clearCart(): void {
  window.localStorage.removeItem(CART_STORAGE_KEY);
  cartSnapshot = EMPTY_SNAPSHOT;
  window.dispatchEvent(new Event(CART_UPDATED_EVENT));
}

export function subscribeToCart(onChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === CART_STORAGE_KEY) {
      cartSnapshot = readCartSnapshot();
      onChange();
    }
  };
  window.addEventListener(CART_UPDATED_EVENT, onChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CART_UPDATED_EVENT, onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

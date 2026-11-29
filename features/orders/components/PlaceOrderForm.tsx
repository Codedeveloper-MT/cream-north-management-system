"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { getCurrentProfile } from "@/features/auth/services/auth";
import type { UserProfile } from "@/features/auth/services/auth";
import {
  clearCart,
  getCartSnapshot,
  getServerCartSnapshot,
  subscribeToCart,
} from "@/features/cart/services/cart-storage";
import { calculateDeliveryEstimate } from "@/features/orders/services/delivery-estimate";
import type { DeliveryEstimate } from "@/features/orders/services/delivery-estimate";
import OrderBasketSummary from "@/features/orders/components/OrderBasketSummary";
import OrderConfirmation from "@/features/orders/components/OrderConfirmation";
import PlaceOrderDetails from "@/features/orders/components/PlaceOrderDetails";
import type { Fulfillment, PlacedOrderSummary } from "@/features/orders/types";
import { createClient } from "@/lib/supabase/client";
import styles from "@/features/orders/components/PlaceOrderForm.module.css";

function getOrderErrorMessage(cause: unknown): string {
  if (
    typeof cause === "object" &&
    cause !== null &&
    "code" in cause &&
    (cause.code === "PGRST202" || cause.code === "PGRST204")
  ) {
    return "Order checkout is not up to date yet. Please contact the store to apply the latest database migration.";
  }

  if (
    typeof cause === "object" &&
    cause !== null &&
    "message" in cause &&
    typeof cause.message === "string" &&
    cause.message.trim()
  ) {
    return cause.message;
  }

  return "We couldn't place your order. Please try again.";
}

export default function PlaceOrderForm() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [fulfillment, setFulfillment] = useState<Fulfillment | null>(null);
  const [deliveryEstimate, setDeliveryEstimate] = useState<DeliveryEstimate | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrderSummary | null>(null);
  const locationRequestId = useRef(0);
  const cart = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot,
  );
  const items = cart.items;
  const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);

  useEffect(() => {
    let active = true;

    getCurrentProfile()
      .then((currentProfile) => {
        if (!active) return;
        if (!currentProfile) {
          setProfileError("We couldn't load your signed-in account details. Please sign in again.");
          return;
        }
        setProfile(currentProfile);
      })
      .catch((cause: unknown) => {
        if (active) {
          setProfileError(
            cause instanceof Error ? cause.message : "We couldn't load your account details.",
          );
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
      locationRequestId.current += 1;
    };
  }, []);

  function requestDeliveryLocation() {
    const requestId = ++locationRequestId.current;
    setFulfillment("delivery");
    setDeliveryEstimate(null);
    setLocationError(null);
    setLocating(true);

    if (!navigator.geolocation) {
      setLocationError("Your browser does not support location access. Delivery is unavailable.");
      setLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId !== locationRequestId.current) return;
        try {
          setDeliveryEstimate(
            calculateDeliveryEstimate(coords.latitude, coords.longitude),
          );
        } catch (cause) {
          setLocationError(
            cause instanceof Error
              ? cause.message
              : "Unable to estimate delivery from your location.",
          );
        } finally {
          setLocating(false);
        }
      },
      (cause) => {
        if (requestId !== locationRequestId.current) return;
        setLocationError(
          cause.code === 1
            ? "Location permission is required for delivery. Allow location access and try again."
            : cause.code === 3
              ? "We couldn't get your location in time. Try again."
              : "Your device location is unavailable. Try again.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function selectFulfillment(option: Fulfillment) {
    if (option === "delivery") {
      requestDeliveryLocation();
      return;
    }

    locationRequestId.current += 1;
    setFulfillment("collection");
    setDeliveryEstimate(null);
    setLocationError(null);
    setLocating(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    if (items.length === 0) {
      setMessage("Add at least one menu item before placing your order.");
      return;
    }
    if (cart.error) {
      setMessage(cart.error);
      return;
    }
    if (!fulfillment) {
      setMessage("Choose delivery or collection before placing your order.");
      return;
    }
    if (fulfillment === "delivery" && !address.trim()) {
      setMessage("Enter a street address for delivery.");
      return;
    }
    if (fulfillment === "delivery" && !deliveryEstimate) {
      setMessage("Allow location access to calculate your delivery fee.");
      return;
    }
    if (!profile?.name || !profile.email || !profile.phone) {
      setMessage(
        "Your account is missing name, email, or phone details. Update your account before ordering.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await createClient().rpc(
        "place_customer_order_with_delivery_estimate",
        {
          p_items: items.map(({ id, quantity, price }) => ({ id, quantity, price })),
          p_fulfillment: fulfillment,
          p_whatsapp: whatsapp.trim() || null,
          p_delivery_address: address.trim() || null,
          p_delivery_distance_km: deliveryEstimate?.distanceKm ?? null,
        },
      );

      if (error) throw error;
      if (typeof data !== "string" || !/^CN\d{9}$/.test(data)) {
        throw new Error("The order was saved but the confirmation number was not returned.");
      }

      setOrderNumber(data);
      setPlacedOrder({
        items,
        fulfillment,
        whatsapp: whatsapp.trim(),
        address: address.trim(),
        subtotal,
        estimate: fulfillment === "delivery" ? deliveryEstimate : null,
      });
      try {
        clearCart();
      } catch {
        setMessage("Your order was placed, but the saved basket could not be cleared.");
      }
    } catch (cause) {
      setMessage(getOrderErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  const profileReady =
    Boolean(profile?.name && profile.email && profile.phone) && !profileLoading;

  return (
    <section className={styles.page} aria-labelledby="place-order-title">
      <p className={styles.eyebrow}>Almost there</p>
      <h1 id="place-order-title" className={styles.title}>
        Your order
      </h1>

      {orderNumber && placedOrder ? (
        <OrderConfirmation
          orderNumber={orderNumber}
          order={placedOrder}
          message={message}
        />
      ) : (
        <div className={styles.columns}>
          <PlaceOrderDetails
            profile={profile}
            profileLoading={profileLoading}
            profileError={profileError}
            profileReady={profileReady}
            fulfillment={fulfillment}
            locating={locating}
            locationError={locationError}
            deliveryEstimate={deliveryEstimate}
            whatsapp={whatsapp}
            address={address}
            submitting={submitting}
            message={message}
            hasItems={items.length > 0}
            cartError={cart.error}
            onWhatsAppChange={setWhatsapp}
            onAddressChange={setAddress}
            onSelectFulfillment={selectFulfillment}
            onRetryLocation={requestDeliveryLocation}
            onSubmit={handleSubmit}
          />
          <OrderBasketSummary
            items={items}
            fulfillment={fulfillment}
            address={address}
            whatsapp={whatsapp}
            deliveryEstimate={deliveryEstimate}
            error={cart.error}
          />
        </div>
      )}
    </section>
  );
}

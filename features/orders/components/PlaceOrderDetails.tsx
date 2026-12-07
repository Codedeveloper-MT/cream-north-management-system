import type { FormEventHandler } from "react";
import type { DeliveryEstimate } from "@/features/orders/services/delivery-estimate";
import type { Fulfillment } from "@/features/orders/types";
import { formatPrice } from "@/features/orders/format-price";
import type { UserProfile } from "@/features/auth/services/auth";
import styles from "@/theme/features/orders/components/PlaceOrderForm.module.css";

type Props = {
  fulfillment: Fulfillment | null;
  locating: boolean;
  locationError: string | null;
  deliveryEstimate: DeliveryEstimate | null;
  whatsapp: string;
  address: string;
  submitting: boolean;
  message: string | null;
  hasItems: boolean;
  cartError: string | null;
  profileLoading: boolean;
  profileMissing: boolean;
  profile: UserProfile | null;
  onWhatsAppChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  onSelectFulfillment: (option: Fulfillment) => void;
  onRetryLocation: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export default function PlaceOrderDetails({
  fulfillment,
  locating,
  locationError,
  deliveryEstimate,
  whatsapp,
  address,
  submitting,
  message,
  hasItems,
  cartError,
  profileLoading,
  profileMissing,
  profile,
  onWhatsAppChange,
  onAddressChange,
  onSelectFulfillment,
  onRetryLocation,
  onSubmit,
}: Props) {
  const submitDisabled =
    submitting ||
    profileLoading ||
    profileMissing ||
    !hasItems ||
    !fulfillment ||
    (fulfillment === "delivery" && (!deliveryEstimate || locating)) ||
    Boolean(cartError);

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>Order details</h2>
      <p className={styles.description}>
        Add a WhatsApp number if you would like us to contact you about your order.
      </p>

      <form className={styles.form} onSubmit={onSubmit}>
        {profileMissing && (
          <p className={styles.message} role="alert">
            Your account is missing name, email, or phone details.{" "}
            <a href="/profile">Update your account before ordering</a>.
          </p>
        )}

        <section className={styles.contactSection} aria-labelledby="contact-details-title">
          <h3 id="contact-details-title" className={styles.contactTitle}>
            Your contact details
          </h3>
          <p className={styles.contactDescription}>
            These details come from your account and can only be changed in your{" "}
            <a href="/profile">profile</a>.
          </p>
          {profileLoading ? (
            <p className={styles.message} role="status">Loading your registered details…</p>
          ) : profile ? (
            <dl className={styles.contactDetails}>
              <div>
                <dt>Full name</dt>
                <dd>{profile.name || "Not provided"}</dd>
              </div>
              <div>
                <dt>Phone number</dt>
                <dd>{profile.phone || "Not provided"}</dd>
              </div>
              <div>
                <dt>Email address</dt>
                <dd>{profile.email || "Not provided"}</dd>
              </div>
            </dl>
          ) : null}
        </section>

        <label className={styles.field}>
          <span>WhatsApp number <small>(optional)</small></span>
          <input
            name="whatsapp"
            type="tel"
            autoComplete="tel"
            placeholder="071 234 5678"
            value={whatsapp}
            onChange={(event) => onWhatsAppChange(event.target.value)}
          />
        </label>

        <fieldset className={styles.fulfillment}>
          <legend>How would you like to receive your order?</legend>
          <label>
            <input
              type="radio"
              name="fulfillment"
              value="collection"
              required
              checked={fulfillment === "collection"}
              onChange={() => onSelectFulfillment("collection")}
            />
            <span>Collection</span>
          </label>
          <label>
            <input
              type="radio"
              name="fulfillment"
              value="delivery"
              required
              checked={fulfillment === "delivery"}
              onChange={() => onSelectFulfillment("delivery")}
            />
            <span>Delivery</span>
          </label>
        </fieldset>

        {fulfillment === "collection" && (
          <p className={styles.collection}>Collection at Cream North, Esikhawini.</p>
        )}

        {fulfillment === "delivery" && (
          <div className={styles.locationStatus}>
            {locating && <p role="status">Getting your location and estimating delivery…</p>}
            {locationError && (
              <div>
                <p className={styles.message} role="alert">{locationError}</p>
                <button
                  type="button"
                  className={styles.retryLocation}
                  onClick={onRetryLocation}
                >
                  Try location again
                </button>
              </div>
            )}
            {deliveryEstimate && (
              <p role="status">
                Estimated distance: {deliveryEstimate.distanceKm.toFixed(2)} km · Estimated fee:{" "}
                {formatPrice(deliveryEstimate.fee)}
              </p>
            )}
          </div>
        )}

        <label className={styles.field}>
          <span>
            Delivery street address{" "}
            <small>{fulfillment === "delivery" ? "(required for delivery)" : "(optional)"}</small>
          </span>
          <textarea
            name="address"
            autoComplete="street-address"
            placeholder="Street name, suburb, and area"
            rows={2}
            required={fulfillment === "delivery"}
            value={address}
            onChange={(event) => onAddressChange(event.target.value)}
          />
        </label>

        {message && <p className={styles.message} role="alert">{message}</p>}

        <button className={styles.submit} type="submit" disabled={submitDisabled}>
          {submitting ? "Placing your order…" : "Place my order"}
          {!submitting && <span aria-hidden="true"> →</span>}
        </button>
      </form>
    </section>
  );
}

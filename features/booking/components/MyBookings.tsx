"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BOOKING_STATUS_LABELS,
  getCustomerBookings,
  type CustomerBooking,
} from "@/features/booking/services/bookings";
import styles from "@/theme/features/booking/components/MyBookings.module.css";

const BOOKING_PAGE_SIZE = 5;

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-ZA", { dateStyle: "long" }).format(
    new Date(`${value}T12:00:00`),
  );
}

export default function MyBookings() {
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visibleBookingCount, setVisibleBookingCount] = useState(BOOKING_PAGE_SIZE);

  useEffect(() => {
    let active = true;

    void getCustomerBookings()
      .then((loadedBookings) => {
        if (active) setBookings(loadedBookings);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load your bookings.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function refreshBookings() {
    setRefreshing(true);
    setError(null);
    try {
      setBookings(await getCustomerBookings());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to load your bookings.",
      );
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section className={styles.page} aria-labelledby="my-bookings-title">
      <header className={styles.pageHeader}>
        <div className={styles.heading}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowMark} aria-hidden="true" />
            Customer account
          </p>
          <h1 id="my-bookings-title" className={styles.title}>My bookings</h1>
          <p className={styles.description}>
            Keep track of your event requests and the latest updates from our team.
          </p>
        </div>

        <div className={styles.customerActions}>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={() => void refreshBookings()}
            disabled={loading || refreshing}
          >
            {refreshing ? "Refreshing…" : "Refresh status"}
          </button>
          <Link className={styles.newBookingLink} href="/booking">
            Make a booking <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      {loading && bookings.length === 0 && (
        <p className={styles.loading} role="status">Loading your bookings…</p>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!loading && !error && bookings.length === 0 && (
        <div className={styles.empty}>
          <div className={styles.emptyIcon} aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <rect x="7" y="11" width="34" height="30" rx="5" stroke="currentColor" strokeWidth="2" />
              <path d="M15 7v8M33 7v8M7 20h34" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M17 29h5m4 0h5m-14 6h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <div className={styles.emptyContent}>
            <p className={styles.emptyEyebrow}>Your next celebration starts here</p>
            <h2>No bookings yet</h2>
            <p className={styles.emptyDescription}>
              Send us your event details and you can follow every update from this page.
            </p>
            <Link className={styles.newBookingLink} href="/booking">
              Start a booking request <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      )}

      {bookings.length > 0 && (
        <p className={styles.resultCount} aria-live="polite">
          <span>
            Showing <strong>{Math.min(visibleBookingCount, bookings.length)}</strong> of{" "}
            <strong>{bookings.length}</strong> bookings
          </span>
          <span className={styles.resultHint}>Most recent requests appear first</span>
        </p>
      )}
      <div className={styles.bookings}>
        {bookings.slice(0, visibleBookingCount).map((booking) => (
          <article className={styles.booking} key={booking.id}>
            <header className={styles.header}>
              <div>
                <p className={styles.bookingEyebrow}>Booking reference</p>
                <h2>{booking.booking_reference}</h2>
                <p>{booking.eventType} · Submitted {formatDate(booking.eventDate)}</p>
              </div>
              <span className={styles.status} data-status={booking.status}>
                {BOOKING_STATUS_LABELS[booking.status]}
              </span>
            </header>

            <dl className={styles.details}>
              <div className={styles.detail}><dt>Event date</dt><dd>{formatDate(booking.eventDate)}</dd></div>
              <div className={styles.detail}>
                <dt>Event time</dt>
                <dd>{booking.startTime.slice(0, 5)}–{booking.endTime.slice(0, 5)}</dd>
              </div>
              <div className={styles.detail}><dt>Guests</dt><dd>{booking.guestCount}</dd></div>
              <div className={styles.detail}><dt>Venue</dt><dd>{booking.venue}</dd></div>
            </dl>

            <div className={styles.descriptionBlock}>
              <h3>Event description</h3>
              <p>{booking.description}</p>
            </div>
          </article>
        ))}
      </div>
      {bookings.length > BOOKING_PAGE_SIZE && (
        <div className={styles.paginationActions}>
          {visibleBookingCount < bookings.length && (
            <button
              type="button"
              className={styles.viewMoreButton}
              onClick={() =>
                setVisibleBookingCount((count) =>
                  Math.min(count + BOOKING_PAGE_SIZE, bookings.length),
                )
              }
            >
              View more bookings
            </button>
          )}
          {visibleBookingCount > BOOKING_PAGE_SIZE && (
            <button
              type="button"
              className={styles.viewLessButton}
              onClick={() => setVisibleBookingCount(BOOKING_PAGE_SIZE)}
            >
              View fewer bookings
            </button>
          )}
        </div>
      )}
    </section>
  );
}

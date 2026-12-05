"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BOOKING_STATUS_LABELS,
  BOOKING_STATUS_VALUES,
  getCustomerBookings,
  updateCustomerBookingStatus,
  type BookingStatus,
  type CustomerBooking,
} from "@/features/booking/services/bookings";
import { createClient } from "@/lib/supabase/client";
import styles from "@/theme/features/booking/components/CustomerBookingManagement.module.css";

const STAFF_STATUS_ACTIONS: readonly {
  status: BookingStatus;
  label: string;
}[] = [
  { status: "reviewing", label: "Review your booking" },
  { status: "attending", label: "Attending booking" },
  { status: "waiting_approval", label: "Waiting for approval" },
  { status: "waiting_call", label: "Wait for a call" },
  { status: "confirmed", label: "Confirm booking" },
  { status: "completed", label: "Mark completed" },
  { status: "cancelled", label: "Cancel booking" },
];

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium" }).format(
    new Date(`${value}T12:00:00`),
  );
}

function formatSubmittedAt(value: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function CustomerBookingManagement() {
  const router = useRouter();
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<BookingStatus | "all">("all");
  const [eventTypeFilter, setEventTypeFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [updatingBooking, setUpdatingBooking] = useState<{
    id: string;
    status: BookingStatus;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadBookings() {
      try {
        const supabase = createClient();
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;

        if (!user) {
          router.replace("/management/manangement-system");
          return;
        }

        const { data: staff, error: staffError } = await supabase
          .from("staff_profiles")
          .select("is_active")
          .eq("id", user.id)
          .maybeSingle();
        if (staffError) throw staffError;

        if (!staff?.is_active) {
          router.replace("/management/manangement-system");
          return;
        }

        const customerBookings = await getCustomerBookings();
        if (active) setBookings(customerBookings);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load customer bookings.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadBookings();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleStatusUpdate(
    booking: CustomerBooking,
    status: BookingStatus,
  ) {
    if (booking.status === status || updatingBooking) return;

    setUpdatingBooking({ id: booking.id, status });
    setActionError(null);
    setActionNotice(null);
    try {
      await updateCustomerBookingStatus(booking.id, status);
      setBookings((current) =>
        current.map((item) =>
          item.id === booking.id ? { ...item, status } : item,
        ),
      );
      setActionNotice(
        `${booking.booking_reference} updated: ${BOOKING_STATUS_LABELS[status]}.`,
      );
    } catch (cause) {
      setActionError(
        cause instanceof Error
          ? cause.message
          : "Unable to update the booking status.",
      );
    } finally {
      setUpdatingBooking(null);
    }
  }

  const eventTypes = useMemo(
    () => Array.from(new Set(bookings.map((booking) => booking.eventType))).sort(),
    [bookings],
  );
  const dateRangeError =
    dateFrom && dateTo && dateFrom > dateTo
      ? "The start date must be on or before the end date."
      : null;
  const filteredBookings = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();
    return bookings.filter((booking) => {
      const matchesStatus =
        statusFilter === "all" || booking.status === statusFilter;
      const matchesEventType =
        eventTypeFilter === "all" || booking.eventType === eventTypeFilter;
      const matchesDate =
        (!dateFrom || booking.eventDate >= dateFrom) &&
        (!dateTo || booking.eventDate <= dateTo);
      const searchableText = [
        booking.booking_reference,
        booking.customer_name,
        booking.customer_phone,
        booking.customer_email,
        booking.eventType,
        booking.venue,
      ]
        .join(" ")
        .toLowerCase();
      return (
        matchesStatus &&
        matchesEventType &&
        matchesDate &&
        searchableText.includes(searchTerm)
      );
    });
  }, [bookings, dateFrom, dateTo, eventTypeFilter, query, statusFilter]);

  function clearFilters() {
    setQuery("");
    setStatusFilter("all");
    setEventTypeFilter("all");
    setDateFrom("");
    setDateTo("");
  }

  return (
    <section className={styles.page}>
      <p className={styles.eyebrow}>Management</p>
      <h1 className={styles.title}>Customer bookings</h1>
      <p className={styles.description}>
        Review event requests submitted by customers.
      </p>

      {loading && <p role="status">Loading customer bookings…</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {actionError && <p className={styles.error} role="alert">{actionError}</p>}
      {actionNotice && <p className={styles.notice} role="status">{actionNotice}</p>}
      {!loading && !error && bookings.length === 0 && (
        <div className={styles.empty}>There are no customer bookings yet.</div>
      )}

      {!loading && !error && bookings.length > 0 && (
        <>
          <section className={styles.filters} aria-label="Filter customer bookings">
            <label className={styles.searchField}>
              <span>Search bookings</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Reference, customer, phone, email, venue"
              />
            </label>
            <label>
              <span>Status</span>
              <select
                value={statusFilter}
                onChange={(event) => {
                  const value = event.target.value;
                  setStatusFilter(
                    value === "all"
                      ? "all"
                      : BOOKING_STATUS_VALUES.find((status) => status === value) ?? "all",
                  );
                }}
              >
                <option value="all">All statuses</option>
                {BOOKING_STATUS_VALUES.map((status) => (
                  <option value={status} key={status}>
                    {BOOKING_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Event type</span>
              <select
                value={eventTypeFilter}
                onChange={(event) => setEventTypeFilter(event.target.value)}
              >
                <option value="all">All event types</option>
                {eventTypes.map((eventType) => (
                  <option value={eventType} key={eventType}>{eventType}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Event date from</span>
              <input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => setDateFrom(event.target.value)}
              />
            </label>
            <label>
              <span>Event date to</span>
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => setDateTo(event.target.value)}
              />
            </label>
            <button type="button" className={styles.clearFilters} onClick={clearFilters}>
              Clear filters
            </button>
          </section>
          {dateRangeError && (
            <p className={styles.error} role="alert">{dateRangeError}</p>
          )}
          <p className={styles.resultCount} aria-live="polite">
            Showing {filteredBookings.length} of {bookings.length} bookings
          </p>
        </>
      )}

      {!loading &&
        !error &&
        !dateRangeError &&
        bookings.length > 0 &&
        filteredBookings.length === 0 && (
        <div className={styles.empty}>
          No bookings match these filters. Try changing or clearing the filters.
        </div>
      )}

      <div className={styles.bookings}>
        {!dateRangeError && filteredBookings.map((booking) => (
          <article className={styles.booking} key={booking.id}>
            <header className={styles.header}>
              <div>
                <h2>{booking.booking_reference}</h2>
                <p>Submitted {formatSubmittedAt(booking.created_at)}</p>
              </div>
              <span className={styles.status} data-status={booking.status}>
                {BOOKING_STATUS_LABELS[booking.status]}
              </span>
            </header>

            <dl className={styles.details}>
              <div><dt>Customer</dt><dd>{booking.customer_name}</dd></div>
              <div><dt>Phone</dt><dd>{booking.customer_phone}</dd></div>
              <div><dt>Email</dt><dd>{booking.customer_email}</dd></div>
              <div><dt>Event type</dt><dd>{booking.eventType}</dd></div>
              <div><dt>Event date</dt><dd>{formatDate(booking.eventDate)}</dd></div>
              <div>
                <dt>Event time</dt>
                <dd>{booking.startTime.slice(0, 5)}–{booking.endTime.slice(0, 5)}</dd>
              </div>
              <div><dt>Guests</dt><dd>{booking.guestCount}</dd></div>
              <div><dt>Venue</dt><dd>{booking.venue}</dd></div>
            </dl>

            <div className={styles.descriptionBlock}>
              <h3>Event description</h3>
              <p>{booking.description}</p>
            </div>

            <section
              className={styles.statusActions}
              aria-label={`Update status for booking ${booking.booking_reference}`}
            >
              <h3>Update booking status</h3>
              <div className={styles.statusActionButtons}>
                {STAFF_STATUS_ACTIONS.map(({ status, label }) => (
                  <button
                    className={`${styles.statusAction} ${
                      booking.status === status ? styles.statusActionCurrent : ""
                    }`}
                    type="button"
                    key={status}
                    disabled={updatingBooking !== null || booking.status === status}
                    onClick={() => void handleStatusUpdate(booking, status)}
                  >
                    {updatingBooking?.id === booking.id &&
                    updatingBooking.status === status
                      ? "Saving…"
                      : label}
                  </button>
                ))}
              </div>
            </section>
          </article>
        ))}
      </div>
    </section>
  );
}

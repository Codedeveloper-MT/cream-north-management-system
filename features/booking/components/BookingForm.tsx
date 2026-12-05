"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import {
  getCurrentProfile,
  type UserProfile,
} from "@/features/auth/services/auth";
import {
  BOOKING_STATUS_LABELS,
  submitBookingRequest,
  type BookingRequest,
  type BookingStatus,
} from "@/features/booking/services/bookings";
import styles from "@/theme/features/booking/components/BookingForm.module.css";

const EVENT_TYPES = [
  "Birthday",
  "Wedding",
  "Corporate",
  "School function",
  "Community event",
  "Other",
];

type Errors = Record<string, string>;

type SubmittedBooking = {
  reference: string;
  eventType: string;
  eventDate: string;
  whatsAppUrl: string;
  status: BookingStatus;
};

function getErrorMessage(cause: unknown): string {
  if (cause instanceof Error) return cause.message;
  return "Unable to submit your booking request. Please try again.";
}

export default function BookingForm() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedBooking, setSubmittedBooking] =
    useState<SubmittedBooking | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const currentProfile = await getCurrentProfile();
        if (active) setProfile(currentProfile);
      } catch (cause) {
        if (active) {
          setProfileError(getErrorMessage(cause));
        }
      } finally {
        if (active) setProfileLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  function validate(data: FormData): Errors {
    const foundErrors: Errors = {};
    const get = (key: string) => String(data.get(key) ?? "").trim();
    const today = new Date().toISOString().slice(0, 10);

    if (!get("eventType")) foundErrors.eventType = "Select an event type.";
    if (!get("eventDate")) foundErrors.eventDate = "Choose the event date.";
    else if (get("eventDate") < today) {
      foundErrors.eventDate = "The date can't be in the past.";
    }
    if (!get("startTime")) foundErrors.startTime = "Choose a start time.";
    if (!get("endTime")) foundErrors.endTime = "Choose an end time.";
    else if (get("startTime") && get("endTime") <= get("startTime")) {
      foundErrors.endTime = "End time must be after the start time.";
    }
    if (get("venue").length < 5) foundErrors.venue = "Enter the venue or address.";
    if (!(Number(get("guestCount")) >= 1)) {
      foundErrors.guestCount = "Enter the number of guests.";
    }
    if (get("description").length < 10) {
      foundErrors.description = "Describe your event in at least 10 characters.";
    }
    return foundErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const data = new FormData(event.currentTarget);
    const foundErrors = validate(data);
    setErrors(foundErrors);
    setSubmitError(null);
    if (Object.keys(foundErrors).length > 0) return;

    if (
      !profile?.name.trim() ||
      !profile.phone.trim() ||
      !profile.email.trim()
    ) {
      setSubmitError(
        "Your account is missing contact details. Update your profile before submitting a booking request.",
      );
      return;
    }

    const booking: BookingRequest = {
      eventType: String(data.get("eventType") ?? "").trim(),
      eventDate: String(data.get("eventDate") ?? ""),
      startTime: String(data.get("startTime") ?? ""),
      endTime: String(data.get("endTime") ?? ""),
      guestCount: Number(data.get("guestCount")),
      venue: String(data.get("venue") ?? "").trim(),
      description: String(data.get("description") ?? "").trim(),
    };

    setSubmitting(true);
    try {
      const reference = await submitBookingRequest(booking);
      const message =
        `Hi Cream North, I submitted booking request ${reference} for a ` +
        `${booking.eventType} on ${booking.eventDate} and would like to confirm it.`;
      setSubmittedBooking({
        reference,
        eventType: booking.eventType,
        eventDate: booking.eventDate,
        whatsAppUrl: `https://wa.me/27794774962?text=${encodeURIComponent(message)}`,
        status: "pending",
      });
    } catch (cause) {
      setSubmitError(getErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedBooking) {
    return (
      <section
        className={styles.success}
        aria-labelledby="booking-success-title"
        role="status"
      >
        <h1 id="booking-success-title" className={styles.title}>
          Booking request submitted
        </h1>
        <p className={styles.intro}>
          Your request has been saved. Keep this reference for your records.
        </p>
        <p className={styles.reference}>
          <span>Booking reference</span>
          <strong>{submittedBooking.reference}</strong>
        </p>
        <p className={styles.successNote}>
          Your {submittedBooking.eventType.toLowerCase()} request for{" "}
          {submittedBooking.eventDate} is saved for the Cream North team.
        </p>
        <p className={styles.bookingStatus}>
          <span>Current status</span>
          <strong>{BOOKING_STATUS_LABELS[submittedBooking.status]}</strong>
        </p>
        <Link className={styles.myBookingsLink} href="/my-bookings">
          View all my bookings
        </Link>
        <div className={styles.contactActions}>
          <a className={styles.submit} href="tel:+27794774962">
            Call 079 477 4962
          </a>
          <a
            className={styles.whatsapp}
            href={submittedBooking.whatsAppUrl}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp Cream North
          </a>
        </div>
        <button
          type="button"
          className={styles.reset}
          onClick={() => setSubmittedBooking(null)}
        >
          Make another booking request
        </button>
      </section>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <h1 className={styles.title}>Book Cream North for your event</h1>
      <p className={styles.intro}>
        Submit your event details for the Cream North team to review.
      </p>

      <h2 className={styles.sectionTitle}>Your account details</h2>
      {profileLoading && <p role="status">Loading your registered details…</p>}
      {profileError && <p className={styles.error} role="alert">{profileError}</p>}
      {profile && (
        <div className={styles.grid}>
          <Field label="Full name">
            <input value={profile.name} type="text" autoComplete="name" readOnly />
          </Field>
          <Field label="Phone number">
            <input value={profile.phone} type="tel" autoComplete="tel" readOnly />
          </Field>
          <Field label="Email">
            <input value={profile.email} type="email" autoComplete="email" readOnly />
          </Field>
        </div>
      )}

      <h2 className={styles.sectionTitle}>Event details</h2>
      <div className={styles.grid}>
        <Field label="Event type" error={errors.eventType}>
          <select name="eventType" defaultValue="" required>
            <option value="" disabled>Select…</option>
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </Field>

        <Field label="Event date" error={errors.eventDate}>
          <input
            name="eventDate"
            type="date"
            required
            onFocus={(event) => {
              event.currentTarget.min = new Date().toISOString().slice(0, 10);
            }}
          />
        </Field>

        <Field label="Start time" error={errors.startTime}>
          <input name="startTime" type="time" required />
        </Field>

        <Field label="End time" error={errors.endTime}>
          <input name="endTime" type="time" required />
        </Field>

        <Field label="Number of guests" error={errors.guestCount}>
          <input name="guestCount" type="number" min={1} inputMode="numeric" required />
        </Field>

        <Field label="Venue / address" error={errors.venue}>
          <input
            name="venue"
            type="text"
            autoComplete="street-address"
            maxLength={250}
            required
          />
        </Field>
      </div>

      <Field label="Description of your event" error={errors.description}>
        <textarea name="description" rows={5} minLength={10} maxLength={1000} required />
      </Field>

      {submitError && <p className={styles.error} role="alert">{submitError}</p>}
      <button
        type="submit"
        className={styles.submit}
        disabled={submitting || profileLoading || Boolean(profileError)}
      >
        {submitting ? "Submitting…" : "Submit booking request"}
      </button>
    </form>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
      {error && <span className={styles.error}>{error}</span>}
    </label>
  );
}

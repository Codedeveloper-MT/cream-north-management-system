"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import styles from "@/features/booking/components/BookingForm.module.css";

const EVENT_TYPES = ["Birthday", "Wedding", "Corporate", "School function", "Community event", "Other"];

type Errors = Record<string, string>;

export default function BookingForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [whatsAppUrl, setWhatsAppUrl] = useState("");

  function validate(data: FormData): Errors {
    const errors: Errors = {};
    const get = (key: string) => String(data.get(key) ?? "").trim();
    const today = new Date().toISOString().slice(0, 10);

    if (get("name").length < 2) errors.name = "Please enter your full name.";
    if (!/^(\+27|0)[0-9\s]{9,12}$/.test(get("phone"))) {
      errors.phone = "Enter a valid phone number, e.g. 071 234 5678.";
    }
    if (!/^\S+@\S+\.\S+$/.test(get("email"))) errors.email = "Enter a valid email address.";
    if (!get("eventType")) errors.eventType = "Select an event type.";
    if (!get("date")) errors.date = "Choose the event date.";
    else if (get("date") < today) errors.date = "The date can't be in the past.";
    if (!get("time")) errors.time = "Choose a start time.";
    if (!get("endTime")) errors.endTime = "Choose an end time.";
    else if (get("time") && get("endTime") <= get("time")) {
      errors.endTime = "End time must be after the start time.";
    }
    if (get("venue").length < 5) errors.venue = "Enter the venue or address.";
    if (!(Number(get("guests")) >= 1)) errors.guests = "Enter the number of guests.";
    if (get("description").length < 10) {
      errors.description = "Describe your event in at least 10 characters.";
    }
    return errors;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const foundErrors = validate(data);
    setErrors(foundErrors);
    if (Object.keys(foundErrors).length > 0) return;

    const eventType = String(data.get("eventType") ?? "");
    const date = String(data.get("date") ?? "");
    const message = `Hi Cream North, I submitted a ${eventType} booking request for ${date} and would like to confirm it.`;
    setWhatsAppUrl(`https://wa.me/27794774962?text=${encodeURIComponent(message)}`);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <section className={styles.success} aria-labelledby="booking-success-title" role="status">
        <h1 id="booking-success-title" className={styles.title}>
          Your booking request is ready
        </h1>
        <p className={styles.intro}>
          To confirm your event, call or WhatsApp Cream North on <strong>079 477 4962</strong>.
        </p>
        <p className={styles.successNote}>
          This form has not sent your details. Please contact us directly to complete the booking.
        </p>
        <div className={styles.contactActions}>
          <a className={styles.submit} href="tel:+27794774962">
            Call 079 477 4962
          </a>
          <a
            className={styles.whatsapp}
            href={whatsAppUrl}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp Cream North
          </a>
        </div>
        <button type="button" className={styles.reset} onClick={() => setSubmitted(false)}>
          Make another booking request
        </button>
      </section>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <h1 className={styles.title}>Book Cream North for your event</h1>
      <p className={styles.intro}>
        Describe your event, then call or WhatsApp us to confirm your request.
      </p>

      <div className={styles.grid}>
        <Field label="Full name" error={errors.name}>
          <input name="name" type="text" autoComplete="name" required />
        </Field>

        <Field label="Phone number" error={errors.phone}>
          <input name="phone" type="tel" autoComplete="tel" placeholder="071 234 5678" required />
        </Field>

        <Field label="Email" error={errors.email}>
          <input name="email" type="email" autoComplete="email" required />
        </Field>

        <Field label="Event type" error={errors.eventType}>
          <select name="eventType" defaultValue="" required>
            <option value="" disabled>Select…</option>
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </Field>

        <Field label="Event date" error={errors.date}>
          <input
            name="date"
            type="date"
            required
            onFocus={(event) => {
              event.currentTarget.min = new Date().toISOString().slice(0, 10);
            }}
          />
        </Field>

        <Field label="Start time" error={errors.time}>
          <input name="time" type="time" required />
        </Field>

        <Field label="End time" error={errors.endTime}>
          <input name="endTime" type="time" required />
        </Field>

        <Field label="Number of guests" error={errors.guests}>
          <input name="guests" type="number" min={1} inputMode="numeric" required />
        </Field>

        <Field label="Venue / address" error={errors.venue}>
          <input name="venue" type="text" autoComplete="street-address" required />
        </Field>
      </div>

      <Field label="Description of your event" error={errors.description}>
        <textarea name="description" rows={5} minLength={10} maxLength={1000} required />
      </Field>

      <button type="submit" className={styles.submit}>
        Submit booking request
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
  children: React.ReactNode;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
      {error && <span className={styles.error}>{error}</span>}
    </label>
  );
}

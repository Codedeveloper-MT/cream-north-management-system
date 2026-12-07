"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  getCurrentProfile,
  updateCurrentProfile,
} from "@/features/auth/services/auth";
import type { UserProfile } from "@/features/auth/services/auth";
import styles from "@/theme/features/profile/components/ProfileDetails.module.css";

export default function ProfileDetails() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    setProfile(null);
    try {
      const currentProfile = await getCurrentProfile();
      if (!currentProfile) {
        setError("We couldn't find your signed-in profile. Please sign in again.");
        return;
      }
      setProfile(currentProfile);
      setName(currentProfile.name);
      setPhone(currentProfile.phone);
      setAddress(currentProfile.address);
      setName(currentProfile.name);
      setPhone(currentProfile.phone);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "We couldn't load your profile.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    void getCurrentProfile()
      .then((currentProfile) => {
        if (!active) return;
        if (!currentProfile) {
          setError("We couldn't find your signed-in profile. Please sign in again.");
          return;
        }
        setProfile(currentProfile);
        setName(currentProfile.name);
        setPhone(currentProfile.phone);
        setAddress(currentProfile.address);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "We couldn't load your profile.",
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await updateCurrentProfile({ name, phone, address });
      setProfile(updated);
      setName(updated.name);
      setPhone(updated.phone);
      setAddress(updated.address);
      setSuccess("Your account details have been updated.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "We couldn't update your profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="profile-title">
      <p className={styles.eyebrow}>Customer account</p>
      <h1 id="profile-title">My Profile</h1>
      <p className={styles.description}>
        Your account details for Cream North.
      </p>

      {loading && <p role="status">Loading your profile…</p>}
      {error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => void loadProfile()}>
            Try again
          </button>
        </div>
      )}
      {!loading && profile && (
        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.field}>
            <span>Full name</span>
            <input
              name="name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>

          <div className={styles.readOnlyField}>
            <span>Email address</span>
            <strong>{profile.email || "Not available"}</strong>
            <small>Email address cannot be changed here.</small>
          </div>

          <label className={styles.field}>
            <span>Cellphone number</span>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
            />
          </label>

          <label className={styles.field}>
            <span>Address <small>(optional)</small></span>
            <textarea
              name="address"
              autoComplete="street-address"
              rows={3}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
          </label>

          <p className={styles.memberSince}>
            Member since{" "}
            {profile.createdAt
              ? new Intl.DateTimeFormat(undefined, {
                  dateStyle: "long",
                }).format(new Date(profile.createdAt))
              : "Not available"}
          </p>

          {success && <p className={styles.success} role="status">{success}</p>}
          <button className={styles.save} type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save account details"}
          </button>
        </form>
      )}
    </section>
  );
}


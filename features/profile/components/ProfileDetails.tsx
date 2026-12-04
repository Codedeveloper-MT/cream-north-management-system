"use client";

import { useCallback, useEffect, useState } from "react";
import { getCurrentProfile } from "@/features/auth/services/auth";
import type { UserProfile } from "@/features/auth/services/auth";
import styles from "@/theme/features/profile/components/ProfileDetails.module.css";

export default function ProfileDetails() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        <dl className={styles.details}>
          <div className={styles.detail}>
            <dt>Full name</dt>
            <dd>{profile.name || "Not provided"}</dd>
          </div>
          <div className={styles.detail}>
            <dt>Email address</dt>
            <dd>{profile.email || "Not available"}</dd>
          </div>
          <div className={styles.detail}>
            <dt>Cellphone number</dt>
            <dd>{profile.phone || "Not available"}</dd>
          </div>
          <div className={styles.detail}>
            <dt>Member since</dt>
            <dd>
              {profile.createdAt
                ? new Intl.DateTimeFormat(undefined, {
                    dateStyle: "long",
                  }).format(new Date(profile.createdAt))
                : "Not available"}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}


"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  AuthCard,
  FormAlert,
  PasswordField,
  SubmitButton,
  formClass,
  linkClass,
} from "@/features/auth/components/AuthParts";
import { createClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const [authorized, setAuthorized] = useState(false);
  const [checkingLink, setCheckingLink] = useState(true);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function checkRecoveryLink() {
      try {
        const supabase = createClient();
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");

        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;

          url.searchParams.delete("code");
          window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        }

        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!data.session) {
          throw new Error("This reset link is invalid or expired. Request a new one.");
        }

        if (active) setAuthorized(true);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "We couldn't verify this reset link. Request a new one.",
          );
        }
      } finally {
        if (active) setCheckingLink(false);
      }
    }

    void checkRecoveryLink();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      setUpdated(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "We couldn't update your password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="Enter and confirm your new password."
      footer={
        <Link href="/my-account" className={linkClass}>
          Back to sign in
        </Link>
      }
    >
      {checkingLink ? (
        <p role="status">Verifying your reset link…</p>
      ) : error && !authorized ? (
        <>
          <FormAlert tone="error">{error}</FormAlert>
          <p>
            <Link href="/forgot-password" className={linkClass}>
              Request another reset link
            </Link>
          </p>
        </>
      ) : updated ? (
        <FormAlert tone="success">Your password has been updated.</FormAlert>
      ) : (
        <form onSubmit={handleSubmit} className={formClass}>
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <PasswordField
            label="New password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordField
            label="Confirm new password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
          <SubmitButton loading={loading} loadingText="Updating password…">
            Update password
          </SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}

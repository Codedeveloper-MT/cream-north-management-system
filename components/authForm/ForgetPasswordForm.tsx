"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  AuthCard,
  FormAlert,
  PasswordField,
  SubmitButton,
  TextField,
  formClass,
  linkClass,
} from "./AuthParts";
import { createClient } from "@/lib/supabase/client";

type Errors = { password?: string; confirmPassword?: string };

export function ForgetPasswordForm() {
  // "request" = ask for the email link. "reset" = opened from the emailed link.
  const [mode, setMode] = useState<"request" | "reset">("request");
  const [checking, setChecking] = useState(false);
  const [done, setDone] = useState(false);

  // Step 1: request link
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  // Step 2: set new password
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cameFromLink =
      params.has("code") || window.location.hash.includes("type=recovery");

    let active = true;
    let recovered = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe = () => {};

    if (cameFromLink) {
      void Promise.resolve().then(() => {
        if (active) setChecking(true);
      });
      timeout = setTimeout(() => {
        if (!active) return;
        if (!recovered) {
          setError("This reset link is invalid or has expired. Request a new one below.");
        }
        setChecking(false);
      }, 3000);
    }

    const subscribeToRecovery = () => {
      try {
        const {
          data: { subscription },
        } = createClient().auth.onAuthStateChange((event, session) => {
          if (event === "PASSWORD_RECOVERY" && session?.user?.email) {
            recovered = true;
            setRecoveryEmail(session.user.email);
            setMode("reset");
            setChecking(false);
          }
        });
        if (!active) {
          subscription.unsubscribe();
          return;
        }
        unsubscribe = () => subscription.unsubscribe();
      } catch (cause) {
        if (!active) return;
        if (timeout) clearTimeout(timeout);
        setError(
          cause instanceof Error
            ? cause.message
            : "Password recovery is not available right now.",
        );
        setChecking(false);
      }
    };

    void Promise.resolve().then(subscribeToRecovery);

    return () => {
      active = false;
      if (timeout) clearTimeout(timeout);
      unsubscribe();
    };
  }, []);

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/forgot-password`,
      });
      if (resetError) throw resetError;
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't send a password reset email. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const found: Errors = {};
    if (password.length < 8) found.password = "Use at least 8 characters.";
    if (confirmPassword !== password) found.confirmPassword = "Passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "We couldn't update your password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <AuthCard title="Checking your link" description="One moment while we verify your reset link." >
        <></>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard
        title="Password updated"
        description="You can now sign in with your new password."
        footer={
          <Link href="/my-account" className={linkClass}>
            Continue to sign in
          </Link>
        }
      >
        <FormAlert tone="success">Your password has been changed.</FormAlert>
      </AuthCard>
    );
  }

  if (mode === "reset") {
    return (
      <AuthCard
        title="Choose a new password"
        description="Enter a new password for your account."
        footer={
          <Link href="/my-account" className={linkClass}>
            Back to sign in
          </Link>
        }
      >
        <form onSubmit={handleReset} className={formClass}>
          {error && <FormAlert tone="error">{error}</FormAlert>}

          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            readOnly
            value={recoveryEmail}
          />

          <PasswordField
            label="New password"
            autoComplete="new-password"
            required
            hint="At least 8 characters."
            value={password}
            error={errors.password}
            onChange={(event) => setPassword(event.target.value)}
          />

          <PasswordField
            label="Confirm password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            error={errors.confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />

          <SubmitButton loading={loading} loadingText="Updating…">
            Update password
          </SubmitButton>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your email and we'll send you a secure password reset link."
      footer={
        <Link href="/my-account" className={linkClass}>
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleRequest} className={formClass}>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        {sent && (
          <FormAlert tone="success">
            If an account exists for this email, a password reset link is on its way.
          </FormAlert>
        )}

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <SubmitButton loading={loading} loadingText="Sending link…">
          {sent ? "Send again" : "Send reset link"}
        </SubmitButton>
      </form>
    </AuthCard>
  );
}

"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginUser } from "@/features/auth/services/login";
import { getSafeNextPath } from "@/features/auth/services/auth";
import { useAuth } from "@/features/auth/components/AuthProvider";
import {
  AuthCard,
  buttonClass,
  FormAlert,
  PasswordField,
  SubmitButton,
  TextField,
  formClass,
  linkClass,
  linkSmallClass,
} from "@/features/auth/components/AuthParts";

export type LoginValues = { email: string; password: string };

export function LoginForm({
  onSubmit,
}: {
  onSubmit?: (values: LoginValues) => Promise<void> | void;
}) {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [values, setValues] = useState<LoginValues>({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSignedIn(false);
    setLoading(true);
    try {
      if (onSubmit) {
        await onSubmit(values);
      } else {
        const result = await loginUser(values);
        if (!result.ok) throw new Error(result.error);
      }

      await refreshAuth();
      setSignedIn(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't sign you in. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Sign in"
      description="Welcome back. Enter your email and password to access your account."
      footer={
        <>
          New here?{" "}
          <Link
            href="/register"
            className={linkClass}
            onClick={(event) => {
              const next = new URLSearchParams(window.location.search).get("next");
              if (!next) return;
              event.preventDefault();
              router.push(`/register?next=${encodeURIComponent(next)}`);
            }}
          >
            Create an account
          </Link>
        </>
      }
    >
      {signedIn ? (
        <div className={formClass}>
          <FormAlert tone="success">You’re signed in successfully.</FormAlert>
          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              router.replace(getSafeNextPath(window.location.search));
              router.refresh();
            }}
          >
            Continue to your account
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={formClass} noValidate={false}>
          {error && <FormAlert tone="error">{error}</FormAlert>}

          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={values.email}
            onChange={(e) => setValues({ ...values, email: e.target.value })}
          />

          <PasswordField
            label="Password"
            autoComplete="current-password"
            required
            value={values.password}
            onChange={(e) => setValues({ ...values, password: e.target.value })}
            labelAction={
              <Link href="/forgot-password" className={linkSmallClass}>
                Forgot password?
              </Link>
            }
          />

          <SubmitButton loading={loading} loadingText="Signing in…">
            Sign in
          </SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}
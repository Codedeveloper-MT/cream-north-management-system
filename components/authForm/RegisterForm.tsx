"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  AuthCard,
  buttonClass,
  FormAlert,
  PasswordField,
  SubmitButton,
  TextField,
  formClass,
  linkClass,
} from "./AuthParts";
import { createClient } from "@/lib/supabase/client";
import {
  getSafeNextPath,
  isTemporaryAuthEnabled,
  startTemporarySession,
} from "@/lib/auth";
import { useAuth } from "./AuthProvider";
import { normalizePhoneNumber } from "@/lib/phone";

export type RegisterValues = {
  name: string;
  email: string;
  phone: string;
  password: string;
};

export function RegisterForm() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [values, setValues] = useState<RegisterValues>({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completion, setCompletion] = useState<"signed-in" | "confirmation" | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setCompletion(null);
    setLoading(true);
    try {
      const name = values.name.trim().replace(/\s+/g, " ");
      const email = values.email.trim().toLowerCase();
      const phone = normalizePhoneNumber(values.phone);

      if (!name) throw new Error("Enter your full name.");
      if (name.length > 100) throw new Error("Your name is too long.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Enter a valid email address.");
      }
      if (!phone) {
        throw new Error("Enter a valid cellphone number, for example +27821234567.");
      }
      if (values.password.length < 8 || values.password.length > 72) {
        throw new Error("Use 8 to 72 characters for your password.");
      }

      if (isTemporaryAuthEnabled()) {
        startTemporarySession(email, name);
      } else {
        const { data, error: signUpError } = await createClient().auth.signUp({
          email,
          password: values.password,
          options: {
            data: { full_name: name, phone },
          },
        });

        if (signUpError) throw signUpError;
        if (!data.session) {
          if (!data.user) {
            throw new Error("We couldn't confirm account creation. Please try again.");
          }
          setCompletion("confirmation");
          return;
        }
      }

      await refreshAuth();
      setCompletion("signed-in");
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't create your account. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Create a customer account"
      description={
        isTemporaryAuthEnabled()
          ? "Temporary development registration: this opens a local session only. No account or password is saved."
          : "Create your account with your name, email, cellphone number, and password. If email confirmation is required, we’ll let you know."
      }
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/my-account"
            className={linkClass}
            onClick={(event) => {
              const next = new URLSearchParams(window.location.search).get("next");
              if (!next) return;
              event.preventDefault();
              router.push(`/my-account?next=${encodeURIComponent(next)}`);
            }}
          >
            Sign in
          </Link>
        </>
      }
    >
      {completion ? (
        <div className={formClass}>
          {completion === "confirmation" ? (
            <>
              <FormAlert tone="success">
                Your account has been created. Check your email for a confirmation link, then sign in.
              </FormAlert>
              <button
                type="button"
                className={buttonClass}
                onClick={() => {
                  const next = new URLSearchParams(window.location.search).get("next");
                  const path = next
                    ? `/my-account?next=${encodeURIComponent(next)}`
                    : "/my-account";
                  router.push(path);
                }}
              >
                Go to sign in
              </button>
            </>
          ) : (
            <>
              <FormAlert tone="success">Your account has been created successfully.</FormAlert>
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
            </>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={formClass}>
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <TextField
            label="Full name"
            autoComplete="name"
            required
            value={values.name}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
          />
          <TextField
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={values.email}
            onChange={(e) => setValues({ ...values, email: e.target.value })}
          />
          <TextField
            label="Cellphone number"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="+27821234567"
            required
            value={values.phone}
            onChange={(e) => setValues({ ...values, phone: e.target.value })}
          />
          <PasswordField
            label="Password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
            value={values.password}
            onChange={(e) => setValues({ ...values, password: e.target.value })}
          />
          <SubmitButton loading={loading} loadingText="Creating account…">
            Create customer account
          </SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}
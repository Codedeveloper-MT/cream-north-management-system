"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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
import {
  getSafeNextPath,
  isTemporaryAuthEnabled,
  startTemporarySession,
} from "@/lib/auth";
import { useAuth } from "./AuthProvider";

export type RegisterValues = {
  name: string;
  email: string;
  password: string;
};

export function RegisterForm({
  onSubmit,
}: {
  onSubmit?: (values: RegisterValues) => Promise<void> | void;
}) {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [values, setValues] = useState<RegisterValues>({
    name: "",
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      if (onSubmit) {
        await onSubmit(values);
      } else if (isTemporaryAuthEnabled()) {
        startTemporarySession(values.email, values.name);
        await refreshAuth();
        router.replace(getSafeNextPath(window.location.search));
        router.refresh();
        return;
      } else {
        const { data, error: signUpError } = await createClient().auth.signUp({
          email: values.email,
          password: values.password,
          options: { data: { full_name: values.name } },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          await refreshAuth();
          router.replace(getSafeNextPath(window.location.search));
          router.refresh();
          return;
        }

        setSuccess("Account created. Check your email to confirm your address before signing in.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't create your account. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Create an account"
      description={
        isTemporaryAuthEnabled()
          ? "Temporary development registration: this opens a local session only. No account or password is saved."
          : "Enter your details to get started."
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
      <form onSubmit={handleSubmit} className={formClass}>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        {success && <FormAlert tone="success">{success}</FormAlert>}
        <TextField
          label="Full name"
          autoComplete="name"
          required
          value={values.name}
          onChange={(e) => setValues({ ...values, name: e.target.value })}
        />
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
          autoComplete="new-password"
          minLength={8}
          required
          value={values.password}
          onChange={(e) => setValues({ ...values, password: e.target.value })}
        />
        <SubmitButton loading={loading} loadingText="Creating account…">
          Create account
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
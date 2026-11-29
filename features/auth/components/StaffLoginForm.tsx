"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import {
  AuthCard,
  FormAlert,
  PasswordField,
  SubmitButton,
  TextField,
  formClass,
} from "@/features/auth/components/AuthParts";

export type StaffLoginValues = {
  email: string;
  password: string;
};

export function StaffLoginForm({
  onSubmit,
}: {
  onSubmit?: (values: StaffLoginValues) => Promise<void> | void;
}) {
  const [values, setValues] = useState<StaffLoginValues>({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await onSubmit?.(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't sign you in. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Staff sign in"
      description="Enter your staff email and password to open the staff portal."
      footer="Forgot your password? Ask your manager to reset it."
    >
      <form onSubmit={handleSubmit} className={formClass}>
        {error && <FormAlert tone="error">{error}</FormAlert>}

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@creamnorth.com"
          required
          value={values.email}
          onChange={(e) => setValues({ ...values, email: e.target.value })}
        />

        <PasswordField
          label="Password"
          autoComplete="current-password"
          maxLength={72}
          required
          value={values.password}
          onChange={(e) => setValues({ ...values, password: e.target.value })}
        />

        <SubmitButton loading={loading} loadingText="Signing in…">
          Sign in
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
import { createClient } from "@/lib/supabase/client";

export type PasswordErrors = { password?: string; confirmPassword?: string };

export type ResetResult = { ok: true } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks the new password and its confirmation. An empty object means valid. */
export function validateNewPassword(password: string, confirmPassword: string): PasswordErrors {
  const errors: PasswordErrors = {};
  if (password.length < 8) errors.password = "Use at least 8 characters.";
  else if (password.length > 72) errors.password = "Use 72 characters or fewer.";
  if (confirmPassword !== password) errors.confirmPassword = "Passwords don't match.";
  return errors;
}

/** Step 1: email the person a reset link that returns to /forgot-password. */
export async function requestPasswordReset(input: string): Promise<ResetResult> {
  const email = input.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email address." };

  const { error } = await createClient().auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/forgot-password`,
  });
  if (error) return { ok: false, error: error.message };

  return { ok: true };
}

/** Step 2: save the new password, then end the recovery session. */
export async function setNewPassword(password: string): Promise<ResetResult> {
  const supabase = createClient();

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, error: error.message };

  // The person arrived through a recovery link and is signed in because of it.
  // Signing out means "Continue to sign in" really does lead to the sign-in page.
  await supabase.auth.signOut();

  return { ok: true };
}
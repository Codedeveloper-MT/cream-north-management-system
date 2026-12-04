import { createClient } from "@/lib/supabase/client";
import {
  isCustomerLoggedIn,
  isStaffLoggedIn,
  signOutCurrentUser,
} from "@/features/auth/services/auth";

export type LoginValues = { email: string; password: string };

export type LoginResult =
  | { ok: true }
  | { ok: false; error: string; needsEmailConfirmation?: boolean };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns the first problem found, or null when everything is valid. */
export function validateLogin(values: LoginValues): string | null {
  if (!EMAIL_RE.test(values.email)) return "Enter a valid email address.";
  if (!values.password) return "Enter your password.";
  return null;
}

/**
 * Validates the details, then signs in with Supabase Auth.
 * Supabase checks the password against its stored hash.
 */
async function signInWithPassword(input: LoginValues): Promise<LoginResult> {
  const values = {
    email: input.email.trim().toLowerCase(),
    password: input.password, // never trimmed or changed
  };

  const problem = validateLogin(values);
  if (problem) return { ok: false, error: problem };

  const { error } = await createClient().auth.signInWithPassword(values);

  if (error) {
    if (error.code === "email_not_confirmed" || /not confirmed/i.test(error.message)) {
      return {
        ok: false,
        error: "Confirm your email address first. Check your inbox for the link.",
        needsEmailConfirmation: true,
      };
    }

    // Same message for a wrong password and an unknown email,
    // so it doesn't reveal which emails have accounts.
    if (error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message)) {
      return { ok: false, error: "Email or password is incorrect." };
    }

    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function loginUser(input: LoginValues): Promise<LoginResult> {
  const result = await signInWithPassword(input);
  if (!result.ok) return result;

  let hasCustomerAccess: boolean;
  try {
    hasCustomerAccess = await isCustomerLoggedIn();
  } catch (error) {
    await signOutCurrentUser();
    throw error;
  }

  if (!hasCustomerAccess) {
    await signOutCurrentUser();
    return {
      ok: false,
      error: "This account cannot access the customer portal. Use the staff sign-in page if you are staff.",
    };
  }

  return { ok: true };
}

export async function loginStaffWithPassword(input: LoginValues): Promise<LoginResult> {
  const result = await signInWithPassword(input);
  if (!result.ok) return result;

  let hasStaffAccess: boolean;
  try {
    hasStaffAccess = await isStaffLoggedIn();
  } catch (error) {
    await signOutCurrentUser();
    throw error;
  }

  if (!hasStaffAccess) {
    await signOutCurrentUser();
    return { ok: false, error: "This account does not have active staff access." };
  }

  return { ok: true };
}


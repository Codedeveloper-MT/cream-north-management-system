"use client";

import { createClient } from "@/lib/supabase/client";

const TEMPORARY_SESSION_KEY = "cn-temporary-auth-email";
const TEMPORARY_PROFILE_EMAIL_KEY = "cn-temporary-profile-email";
const TEMPORARY_PROFILE_NAME_KEY = "cn-temporary-profile-name";
export const STAFF_EMAIL_DOMAIN = "creamnorth-staff.com";

export type UserProfile = {
  name: string;
  email: string;
  phone: string;
  createdAt: string | null;
};

export function isTemporaryAuthEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_ENABLE_TEMPORARY_AUTH === "true"
  );
}

export function startTemporarySession(email: string, name?: string): void {
  if (!isTemporaryAuthEnabled()) {
    throw new Error("Temporary sign-in is only available during development.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedName = name?.trim();

  if (normalizedName) {
    sessionStorage.setItem(TEMPORARY_PROFILE_EMAIL_KEY, normalizedEmail);
    sessionStorage.setItem(TEMPORARY_PROFILE_NAME_KEY, normalizedName);
  } else if (sessionStorage.getItem(TEMPORARY_PROFILE_EMAIL_KEY) !== normalizedEmail) {
    sessionStorage.removeItem(TEMPORARY_PROFILE_EMAIL_KEY);
    sessionStorage.removeItem(TEMPORARY_PROFILE_NAME_KEY);
  }

  sessionStorage.setItem(TEMPORARY_SESSION_KEY, normalizedEmail);
}

export function getSafeNextPath(search: string): string {
  const next = new URLSearchParams(search).get("next");
  return next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : "/menu";
}

export async function signOutCurrentUser(): Promise<void> {
  if (isTemporaryAuthEnabled()) {
    sessionStorage.removeItem(TEMPORARY_SESSION_KEY);
    return;
  }

  const { error } = await createClient().auth.signOut();
  if (error) throw error;
}

export async function isLoggedIn(): Promise<boolean> {
  if (isTemporaryAuthEnabled()) {
    return sessionStorage.getItem(TEMPORARY_SESSION_KEY) !== null;
  }

  const { data, error } = await createClient().auth.getSession();
  if (error) throw error;
  return data.session !== null;
}

export async function isStaffLoggedIn(): Promise<boolean> {
  const { data, error } = await createClient().auth.getUser();
  if (error) throw error;

  const email = data.user?.email?.trim().toLowerCase();
  return email?.endsWith(`@${STAFF_EMAIL_DOMAIN}`) ?? false;
}

export async function getCurrentProfile(): Promise<UserProfile | null> {
  if (isTemporaryAuthEnabled()) {
    const email = sessionStorage.getItem(TEMPORARY_SESSION_KEY);
    if (!email) return null;

    const profileEmail = sessionStorage.getItem(TEMPORARY_PROFILE_EMAIL_KEY);
    return {
      name:
        profileEmail === email
          ? sessionStorage.getItem(TEMPORARY_PROFILE_NAME_KEY) ?? ""
          : "",
      email: email.startsWith("+") ? "" : email,
      phone: email.startsWith("+") ? email : "",
      createdAt: null,
    };
  }

  const { data, error } = await createClient().auth.getUser();
  if (error) throw error;
  if (!data.user) return null;

  const metadata = data.user.user_metadata;
  const name =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : "";

  return {
    name,
    email:
      (typeof metadata.email === "string" ? metadata.email : null) ??
      data.user.email ??
      "",
    phone:
      (typeof metadata.phone === "string" ? metadata.phone : null) ??
      data.user.phone ??
      "",
    createdAt: data.user.created_at ?? null,
  };
}
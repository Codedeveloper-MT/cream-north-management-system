"use client";

import { createClient } from "@/lib/supabase/client";

export type UserProfile = {
  name: string;
  email: string;
  phone: string;
  createdAt: string | null;
};

export function getSafeNextPath(search: string): string {
  const next = new URLSearchParams(search).get("next");
  return next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : "/menu";
}

export async function signOutCurrentUser(): Promise<void> {
  const { error } = await createClient().auth.signOut();
  if (error) throw error;
}

export async function isLoggedIn(): Promise<boolean> {
  const { data, error } = await createClient().auth.getSession();
  if (error) throw error;
  return data.session !== null;
}

export async function isStaffLoggedIn(): Promise<boolean> {
  const { data, error } = await createClient().auth.getUser();
  if (error) throw error;

  if (!data.user) return false;

  const { data: staff, error: staffError } = await createClient()
    .from("staff_profiles")
    .select("id")
    .eq("id", data.user.id)
    .eq("is_active", true)
    .maybeSingle();
  if (staffError) throw staffError;

  return staff !== null;
}

export async function getCurrentProfile(): Promise<UserProfile | null> {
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
"use client";

import { createClient } from "@/lib/supabase/client";

export type UserProfile = {
  name: string;
  email: string;
  phone: string;
  createdAt: string | null;
};

export function getSafeNextPath(search: string, fallback = "/menu"): string {
  const next = new URLSearchParams(search).get("next");
  return next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : fallback;
}

export async function signOutCurrentUser(): Promise<void> {
  const { error } = await createClient().auth.signOut();
  if (error) throw error;
}

export function isAuthSessionMissingError(cause: unknown): boolean {
  return cause instanceof Error && cause.name === "AuthSessionMissingError";
}

export async function isCustomerLoggedIn(): Promise<boolean> {
  const supabase = createClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) return false;

  const { data, error } = await supabase.auth.getUser();
  if (isAuthSessionMissingError(error)) return false;
  if (error) throw error;
  if (!data.user) return false;

  const { data: staff, error: staffError } = await supabase
    .from("staff_profiles")
    .select("id")
    .eq("id", data.user.id)
    .maybeSingle();
  if (staffError) throw staffError;
  if (staff) return false;

  const { data: customer, error: customerError } = await supabase
    .from("customer_profiles")
    .select("id")
    .eq("id", data.user.id)
    .maybeSingle();
  if (customerError) throw customerError;

  return customer !== null;
}

export async function isStaffLoggedIn(): Promise<boolean> {
  const supabase = createClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) return false;

  const { data, error } = await supabase.auth.getUser();
  if (isAuthSessionMissingError(error)) return false;
  if (error) throw error;
  if (!data.user) return false;

  const { data: staff, error: staffError } = await supabase
    .from("staff_profiles")
    .select("id")
    .eq("id", data.user.id)
    .eq("is_active", true)
    .maybeSingle();
  if (staffError) throw staffError;

  return staff !== null;
}

export async function getCurrentProfile(): Promise<UserProfile | null> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) return null;

  const metadata = data.user.user_metadata;
  const { data: profile, error: profileError } = await supabase
    .from("customer_profiles")
    .select("full_name,email,phone_number")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError) throw profileError;

  const name =
    profile?.full_name ||
    (typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : "");

  return {
    name,
    email:
      data.user.email ||
      profile?.email ||
      (typeof metadata.email === "string"
        ? metadata.email
        : ""),
    phone:
      profile?.phone_number ||
      (typeof metadata.phone === "string"
        ? metadata.phone
        : data.user.phone ?? ""),
    createdAt: data.user.created_at ?? null,
  };
}
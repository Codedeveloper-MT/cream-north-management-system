"use client";

import { createClient } from "@/lib/supabase/client";

export type UserProfile = {
  name: string;
  email: string;
  phone: string;
  address: string;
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
    .select("full_name,email,phone_number,address")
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
    address: profile?.address ?? "",
    createdAt: data.user.created_at ?? null,
  };
}

export async function updateCurrentProfile(input: {
  name: string;
  phone: string;
  address?: string;
}): Promise<UserProfile> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Please sign in again.");

  const name = input.name.trim();
  const phone = input.phone.trim();
  if (!name) throw new Error("Enter your full name.");
  if (!phone) throw new Error("Enter your cellphone number.");

  const { error: updateError } = await supabase
    .from("customer_profiles")
    .update({
      full_name: name,
      phone_number: phone,
      ...(input.address !== undefined ? { address: input.address.trim() } : {}),
    })
    .eq("id", data.user.id);
  if (updateError) throw updateError;

  const { error: metadataError } = await supabase.auth.updateUser({
    data: {
      full_name: name,
      name,
      phone,
    },
  });
  if (metadataError) throw metadataError;

  const updatedProfile = await getCurrentProfile();
  if (!updatedProfile) throw new Error("We couldn't reload your profile.");
  return updatedProfile;
}
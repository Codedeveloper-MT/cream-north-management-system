"use client";

import { useRouter } from "next/navigation";
import { StaffLoginForm } from "@/components/authForm/StaffLoginForm";
import type { StaffLoginValues } from "@/components/authForm/StaffLoginForm";
import { createClient } from "@/lib/supabase/client";

const LOGIN_ERROR = "Email, staff number or password is incorrect.";

const normalize = (value: unknown) =>
  String(value ?? "").trim().toLowerCase().replace(/\s+/g, "");

export default function ManagementSystemPage() {
  const router = useRouter();

  async function handleLogin({ email, staffNumber, password }: StaffLoginValues) {
    const supabase = createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) throw new Error(LOGIN_ERROR);

    // The staff number must match the one stored on this account.
    const registered = normalize(data.user.app_metadata?.staff_number);
    if (!registered || registered !== normalize(staffNumber)) {
      await supabase.auth.signOut();
      throw new Error(LOGIN_ERROR);
    }

    router.push("/management");
    router.refresh();
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "1rem",
      }}
    >
      <StaffLoginForm onSubmit={handleLogin} />
    </main>
  );
}
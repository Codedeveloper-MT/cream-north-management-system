"use client";

import { StaffLoginForm } from "@/features/auth/components/StaffLoginForm";
import type { StaffLoginValues } from "@/features/auth/components/StaffLoginForm";
import { loginStaffWithPassword } from "@/features/auth/services/login";

export default function ManagementSystemPage() {
  async function handleLogin(values: StaffLoginValues) {
    const result = await loginStaffWithPassword(values);
    if (!result.ok) throw new Error(result.error);

    window.sessionStorage.setItem("staff-login-success", "true");
    window.location.replace("/management/dashboard");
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
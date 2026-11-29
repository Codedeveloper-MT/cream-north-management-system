"use client";

import { useRouter } from "next/navigation";
import { StaffLoginForm } from "@/features/auth/components/StaffLoginForm";
import type { StaffLoginValues } from "@/features/auth/components/StaffLoginForm";
import { loginStaffWithPassword } from "@/features/auth/services/login";

export default function ManagementSystemPage() {
  const router = useRouter();

  async function handleLogin(values: StaffLoginValues) {
    const result = await loginStaffWithPassword(values);
    if (!result.ok) throw new Error(result.error);

    window.sessionStorage.setItem("staff-login-success", "true");
    router.replace("/management/dashboard");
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
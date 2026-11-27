"use client";

import { useRouter } from "next/navigation";
import { StaffLoginForm } from "@/components/authForm/StaffLoginForm";
import type { StaffLoginValues } from "@/components/authForm/StaffLoginForm";
import { loginStaffWithPassword } from "@/lib/login";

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
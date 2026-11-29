"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import Breadcrumb from "@/components/layout/Breadcrumb";
import Footer from "@/components/layout/Footer";
import NavBar from "@/components/layout/NavBar";
import { AuthProvider, useAuth } from "@/features/auth/components/AuthProvider";

function AppLayout({ children }: { children: ReactNode }) {
  const { status, error } = useAuth();
  const pathname = usePathname();

  if (pathname === "/management" || pathname.startsWith("/management/")) {
    return children;
  }

  return (
    <>
      <NavBar />
      {status === "error" && error && <p role="alert">{error}</p>}
      <Breadcrumb />
      <main className="flex-1">{children}</main>
      {(status === "unauthenticated" || status === "error") && <Footer />}
    </>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AppLayout>{children}</AppLayout>
    </AuthProvider>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ProductManagement from "@/features/menu/components/ProductManagement";
import { createClient } from "@/lib/supabase/client";

type PageState =
  | { status: "loading" }
  | { status: "redirecting" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      supabase: ReturnType<typeof createClient>;
      userId: string;
    };

export default function UploadingMenuClient() {
  const router = useRouter();
  const [page, setPage] = useState<PageState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    async function loadStaffAccess() {
      try {
        const supabase = createClient();
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;

        if (!user) {
          if (active) {
            setPage({ status: "redirecting" });
            router.replace("/management/manangement-system");
          }
          return;
        }

        const { data: staff, error: staffError } = await supabase
          .from("staff_profiles")
          .select("is_active")
          .eq("id", user.id)
          .maybeSingle();
        if (staffError) throw staffError;

        if (!staff || !staff.is_active) {
          if (active) {
            setPage({ status: "redirecting" });
            router.replace("/management/manangement-system");
          }
          return;
        }

        if (active) {
          setPage({
            status: "ready",
            supabase,
            userId: user.id,
          });
        }
      } catch (cause) {
        if (active) {
          setPage({
            status: "error",
            message:
              cause instanceof Error
                ? cause.message
                : "Unable to verify staff access.",
          });
        }
      }
    }

    void loadStaffAccess();
    return () => {
      active = false;
    };
  }, [router]);

  if (page.status === "loading") {
    return <p role="status">Checking staff access…</p>;
  }
  if (page.status === "redirecting") {
    return <p role="status">Redirecting to staff sign in…</p>;
  }
  if (page.status === "error") {
    return <p role="alert">{page.message}</p>;
  }

  return (
    <ProductManagement
      supabase={page.supabase}
      userId={page.userId}
    />
  );
}

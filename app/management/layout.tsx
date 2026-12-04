import type { ReactNode } from "react";
import ManagementLayoutFrame from "@/components/layout/ManagementLayoutFrame";

export const metadata = {
  title: "Management · Cream North",
};

export default function ManagementLayout({ children }: { children: ReactNode }) {
  return <ManagementLayoutFrame>{children}</ManagementLayoutFrame>;
}
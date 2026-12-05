import type { Metadata, Viewport } from "next";
import AppShell from "@/components/layout/AppShell";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@/theme/tokens.css";
import "@/theme/app/globals.css";

export const metadata: Metadata = {
  title: "Cream North",
  description: "The Kasi Ice Cream",
  icons: {
    icon: "/images/logo.jpg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

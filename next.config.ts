import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseImagePattern = supabaseUrl
  ? new URL(
      `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/menu-item/**`
    )
  : null;

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: supabaseImagePattern ? [supabaseImagePattern] : [],
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;

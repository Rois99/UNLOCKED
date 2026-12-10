import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Keep visited pages in the browser's router cache for 30s, so going back
    // to a tab is instant. Server actions still refresh what they change.
    staleTimes: { dynamic: 30, static: 180 },
  },
};

export default nextConfig;

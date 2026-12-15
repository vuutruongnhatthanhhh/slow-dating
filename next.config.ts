import type { NextConfig } from "next";

const config: NextConfig = {
  async headers() {
    const cached = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      { source: "/auth/verify", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/art/:path*", headers: cached },
      { source: "/audio/:path*", headers: cached },
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: "30mb" },
  },
};

export default config;

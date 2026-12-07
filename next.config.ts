import type { NextConfig } from "next";

const config: NextConfig = {
  async headers() {
    return [{ source: "/auth/verify", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] }];
  },
  experimental: {
    serverActions: { bodySizeLimit: "9mb" },
  },
};

export default config;

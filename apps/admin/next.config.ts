import type { NextConfig } from "next";
import { buildSecurityHeaders } from "@branchink/core/headers";

const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  transpilePackages: ["@branchink/core", "@branchink/db", "@branchink/ui"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          ...buildSecurityHeaders({ isDev, allowTurnstile: false }),
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive, nosnippet, noimageindex",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

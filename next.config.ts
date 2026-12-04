import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client"],
  async headers() {
    const noStore = [
      { key: "Cache-Control", value: "private, no-store" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ];
    return ["/", "/login", "/waitlist", "/api/:path*"].map((source) => ({
      source,
      headers: noStore,
    }));
  },
};

export default nextConfig;

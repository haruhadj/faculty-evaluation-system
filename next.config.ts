import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.E2E === "1" ? { distDir: ".next-e2e" } : {}),
  allowedDevOrigins: ["127.0.0.1"],
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), geolocation=(), microphone=()",
          },
        ],
      },
    ];
  },
  outputFileTracingIncludes: {
    "/api/[[...route]]": ["./server/fonts/*.ttf"],
  },
};

export default nextConfig;

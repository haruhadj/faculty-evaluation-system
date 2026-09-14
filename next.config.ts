import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.E2E === "1" ? { distDir: ".next-e2e" } : {}),
  allowedDevOrigins: ["127.0.0.1"],
  reactStrictMode: true,
  outputFileTracingIncludes: {
    "/api/[[...route]]": ["./server/fonts/*.ttf"],
  },
};

export default nextConfig;

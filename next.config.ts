import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    "/api/[[...route]]": ["./server/fonts/*.ttf"],
  },
};

export default nextConfig;

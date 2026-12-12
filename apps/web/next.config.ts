import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@oya/shared"],
  poweredByHeader: false,
  images: { formats: ["image/avif", "image/webp"] },
};
export default nextConfig;

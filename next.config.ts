import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
      remotePatterns: [
          {
              protocol: "https",
              hostname: "images.unsplash.com",
          },
          {
              protocol: "https",
              hostname: "pub-0e2de9f86c094f9a9565f828c48dc9f0.r2.dev",
          },
      ],
  },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      {
        // The filename is the cache key. When a video or poster changes, give it a new name.
        source: "/videos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  // XOOGEO Verifier 挂载：xoomotion.com/xoogeo-verifier → 反代独立 Vercel 项目
  async rewrites() {
    return [
      {
        source: "/xoogeo-verifier",
        destination: "https://xoogeo-verifier.vercel.app/",
      },
      {
        source: "/xoogeo-verifier/:path*",
        destination: "https://xoogeo-verifier.vercel.app/:path*",
      },
    ];
  },
  serverExternalPackages: [
    "@prisma/client",
    "prisma",
    "bcryptjs",
    "sharp",
    "puppeteer-core",
    "@aws-sdk/client-s3",
    "@aws-sdk/s3-request-presigner",
    "unpdf",
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

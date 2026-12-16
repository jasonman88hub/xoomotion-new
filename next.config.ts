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
  // 静态站使用相对路径（assets/*、*.html），且上游开启了 cleanUrls（*.html 会 308 跳到根路径 /xxx），
  // 因此将 /xoogeo-verifier 重定向至 /xoogeo-verifier/index.html 保证相对路径基准目录正确，
  // 并将 *.html 显式重写为上游无后缀路径以消除跨前缀 308 跳转。
  async redirects() {
    return [
      {
        source: "/xoogeo-verifier",
        destination: "/xoogeo-verifier/index.html",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/xoogeo-verifier/index.html",
        destination: "https://xoogeo-verifier.vercel.app/",
      },
      {
        source: "/xoogeo-verifier/:page.html",
        destination: "https://xoogeo-verifier.vercel.app/:page",
      },
      {
        source: "/xoogeo-verifier/:dir/:page.html",
        destination: "https://xoogeo-verifier.vercel.app/:dir/:page",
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

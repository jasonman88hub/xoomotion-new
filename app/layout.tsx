import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { brand, ogImage } from "@/lib/brand";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://127.0.0.1:43123"),
  title: "XOOMOTION",
  description:
    "XOOMOTION is a multilingual AI video tool and a XOOCITY Member. Turn a website, deck, or URL into an explainer video.",
  applicationName: "XOOMOTION",
  icons: {
    icon: [
      { url: brand.faviconSvg, type: "image/svg+xml" },
      { url: brand.faviconIco, sizes: "any" },
    ],
    apple: [{ url: brand.appleTouchIcon, sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    images: [ogImage],
  },
  twitter: {
    card: "summary_large_image",
    images: [ogImage.url],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-white text-slate-900">{children}</body>
    </html>
  );
}

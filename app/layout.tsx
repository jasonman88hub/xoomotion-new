import type { Metadata } from "next";
import { Geist, Noto_Sans, Noto_Sans_Arabic, Noto_Sans_JP, Noto_Sans_KR, Noto_Sans_SC, Noto_Sans_TC, Noto_Sans_Thai } from "next/font/google";
import { brand, ogImage } from "@/lib/brand";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const noto = Noto_Sans({
  subsets: ["latin", "latin-ext", "cyrillic", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto",
  display: "swap",
  preload: false,
});

const notoThai = Noto_Sans_Thai({
  subsets: ["thai"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-thai",
  display: "swap",
  preload: false,
});

const notoArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
  preload: false,
});

const notoSc = Noto_Sans_SC({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-sc",
  display: "swap",
  preload: false,
});

const notoTc = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-tc",
  display: "swap",
  preload: false,
});

const notoJp = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-jp",
  display: "swap",
  preload: false,
});

const notoKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-kr",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://127.0.0.1:43123"),
  title: "XOOMOTION",
  description:
    "XOOMOTION is a multilingual AI video tool and a XOOCITY Member. Turn a website, deck, or URL into an explainer video.",
  applicationName: "XOOMOTION",
  appleWebApp: { capable: true, title: "XOOMOTION", statusBarStyle: "default" },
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
    <html
      lang="en"
      className={`${geist.variable} ${noto.variable} ${notoThai.variable} ${notoArabic.variable} ${notoSc.variable} ${notoTc.variable} ${notoJp.variable} ${notoKr.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-slate-900">{children}</body>
    </html>
  );
}

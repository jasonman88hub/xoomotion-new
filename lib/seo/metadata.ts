import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES, ogLocale, type Locale } from "@/lib/locales";
import { publicPath, type PrivateSection, type PublicPage } from "@/lib/seo/pages";
import { OG_IMAGE_PATH, SITE_NAME, localeAlternates } from "@/lib/site";

const privateTitles: Record<PrivateSection, Record<Locale, string>> = {
  dashboard: { en: "Dashboard", "zh-CN": "工作台", "zh-TW": "工作台" },
  admin: { en: "Admin", "zh-CN": "管理", "zh-TW": "管理" },
  checkout: { en: "Checkout", "zh-CN": "结账", "zh-TW": "結帳" },
  login: { en: "Log in", "zh-CN": "登录", "zh-TW": "登入" },
  signup: { en: "Create account", "zh-CN": "注册", "zh-TW": "註冊" },
  magic: { en: "Sign-in link", "zh-CN": "登录链接", "zh-TW": "登入連結" },
  start: { en: "Start a video", "zh-CN": "开始制作", "zh-TW": "開始製作" },
};

function pageCopy(locale: Locale, page: PublicPage) {
  const dictionary = getDictionary(locale);
  if (page === "home") {
    return {
      title: dictionary.meta.title,
      description: dictionary.meta.description,
      ogTitle: dictionary.meta.ogTitle,
    };
  }
  return dictionary.pages[page];
}

export function publicMetadata(locale: Locale, page: PublicPage): Metadata {
  const path = publicPath(page);
  const alternates = localeAlternates(locale, path);
  const copy = pageCopy(locale, page);
  const image = {
    url: OG_IMAGE_PATH,
    width: 1200,
    height: 630,
    alt: `${SITE_NAME}, a XOOCITY Member`,
  };
  return {
    title: { absolute: copy.title },
    description: copy.description,
    alternates,
    robots: { index: true, follow: true },
    openGraph: {
      title: copy.ogTitle,
      description: copy.description,
      url: alternates.canonical,
      siteName: SITE_NAME,
      locale: ogLocale(locale),
      alternateLocale: LOCALES.filter((item) => item !== locale).map((item) => ogLocale(item)),
      type: "website",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.ogTitle,
      description: copy.description,
      images: [OG_IMAGE_PATH],
    },
  };
}

export function noIndexMetadata(locale: Locale, section: PrivateSection): Metadata {
  return {
    title: privateTitles[section][locale],
    robots: { index: false, follow: false },
  };
}

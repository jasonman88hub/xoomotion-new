import type { Metadata } from "next";
import { LOGO_ALT } from "@/lib/brand";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES, ogLocale, type Locale } from "@/lib/locales";
import { publicPath, type PrivateSection, type PublicPage } from "@/lib/seo/pages";
import { OG_IMAGE_PATH, SITE_NAME, localeAlternates } from "@/lib/site";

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

function privateTitle(locale: Locale, section: PrivateSection) {
  const dictionary = getDictionary(locale);
  switch (section) {
    case "dashboard":
      return dictionary.nav.dashboard;
    case "admin":
      return dictionary.admin.overview;
    case "checkout":
      return dictionary.checkout.cancelTitle;
    case "login":
      return dictionary.auth.loginTitle;
    case "signup":
      return dictionary.auth.signupTitle;
    case "magic":
      return dictionary.auth.magicCta;
    case "verify":
      return dictionary.auth.verifyTitle;
    case "forgot":
      return dictionary.auth.forgotTitle;
    case "reset":
      return dictionary.auth.resetTitle;
    case "start":
      return dictionary.office.newTitle;
    default: {
      const exhaustive: never = section;
      return exhaustive;
    }
  }
}

export function publicMetadata(locale: Locale, page: PublicPage): Metadata {
  const path = publicPath(page);
  const alternates = localeAlternates(locale, path);
  const copy = pageCopy(locale, page);
  const image = {
    url: OG_IMAGE_PATH,
    width: 1200,
    height: 630,
    alt: LOGO_ALT,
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
    title: privateTitle(locale, section),
    robots: { index: false, follow: false },
  };
}

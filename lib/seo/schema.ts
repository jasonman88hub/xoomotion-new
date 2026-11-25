import { xooerDemos } from "@/lib/demo-video";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { pricing, withUsdPrices } from "@/lib/pricing";
import { publicPath, type PublicPage } from "@/lib/seo/pages";
import {
  COMPANY,
  LOGO_PATH,
  PARENT_NAME,
  PARENT_URL,
  SAME_AS,
  SITE_NAME,
  localePath,
  siteUrl,
} from "@/lib/site";

type JsonObject = Record<string, unknown>;

function offers(locale: Locale) {
  const dictionary = getDictionary(locale);
  return pricing.plans.map((plan) => ({
    "@type": "Offer",
    name: dictionary.pricing.names[plan.id],
    price: (plan.unitAmount / 100).toFixed(2),
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    url: localePath(locale, "/pricing"),
    description: dictionary.pricing.blurbs[plan.id],
  }));
}

function organizationNode(origin: string): JsonObject {
  return {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: SITE_NAME,
    legalName: COMPANY,
    url: origin,
    slogan: "a XOOCITY Member",
    logo: {
      "@type": "ImageObject",
      "@id": `${origin}/#logo`,
      url: `${origin}${LOGO_PATH}`,
      width: 512,
      height: 512,
    },
    parentOrganization: {
      "@type": "Organization",
      name: PARENT_NAME,
      url: PARENT_URL,
    },
    sameAs: [...SAME_AS],
    address: {
      "@type": "PostalAddress",
      addressLocality: "Hong Kong",
      addressCountry: "HK",
    },
  };
}

function websiteNode(origin: string): JsonObject {
  return {
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    name: SITE_NAME,
    url: origin,
    inLanguage: ["en", "zh-Hans", "zh-Hant"],
    publisher: { "@id": `${origin}/#organization` },
  };
}

function softwareNode(locale: Locale, origin: string): JsonObject {
  const dictionary = getDictionary(locale);
  return {
    "@type": ["SoftwareApplication", "WebApplication"],
    "@id": `${origin}/#app`,
    name: SITE_NAME,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    description: dictionary.meta.description,
    url: localePath(locale),
    offers: offers(locale),
    publisher: { "@id": `${origin}/#organization` },
    inLanguage: ["en", "zh-Hans", "zh-Hant"],
  };
}

function productNode(locale: Locale): JsonObject {
  const dictionary = getDictionary(locale);
  return {
    "@type": "Product",
    "@id": `${localePath(locale, "/pricing")}#product`,
    name: dictionary.pages.pricing.title,
    description: dictionary.pages.pricing.description,
    brand: { "@type": "Brand", name: SITE_NAME },
    offers: offers(locale),
  };
}

function faqNode(locale: Locale): JsonObject {
  const dictionary = getDictionary(locale);
  return {
    "@type": "FAQPage",
    "@id": `${localePath(locale, "/faq")}#faq`,
    mainEntity: dictionary.faq.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: withUsdPrices(item.a, locale) },
    })),
  };
}

function howToNode(locale: Locale): JsonObject {
  const dictionary = getDictionary(locale);
  return {
    "@type": "HowTo",
    "@id": `${localePath(locale, "/how")}#howto`,
    name: dictionary.pages.how.title,
    description: withUsdPrices(dictionary.pages.how.description, locale),
    step: dictionary.how.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.title,
      text: withUsdPrices(step.body, locale),
      url: `${localePath(locale, "/how")}#how-step-${index + 1}`,
    })),
  };
}

function videoNodes(locale: Locale, origin: string): JsonObject[] {
  const dictionary = getDictionary(locale);
  const shared = {
    uploadDate: xooerDemos.uploadDate,
    duration: xooerDemos.duration,
    inLanguage: "en",
  };
  return [
    {
      "@type": "VideoObject",
      name: dictionary.demo.landscapeTitle,
      description: dictionary.demo.landscapeCaption,
      thumbnailUrl: `${origin}${xooerDemos.landscape.poster}`,
      contentUrl: `${origin}${xooerDemos.landscape.src}`,
      ...shared,
    },
    {
      "@type": "VideoObject",
      name: dictionary.demo.portraitTitle,
      description: dictionary.demo.portraitCaption,
      thumbnailUrl: `${origin}${xooerDemos.portrait.poster}`,
      contentUrl: `${origin}${xooerDemos.portrait.src}`,
      ...shared,
    },
  ];
}

function breadcrumbNode(locale: Locale, page: Exclude<PublicPage, "home">): JsonObject {
  const dictionary = getDictionary(locale);
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: dictionary.pages.homeCrumb,
        item: localePath(locale),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: dictionary.pages[page].crumb,
        item: localePath(locale, publicPath(page)),
      },
    ],
  };
}

export function jsonLdFor(locale: Locale, page: PublicPage) {
  const origin = siteUrl();
  const graph: JsonObject[] = [organizationNode(origin), websiteNode(origin)];
  switch (page) {
    case "home":
      graph.push(
        softwareNode(locale, origin),
        productNode(locale),
        faqNode(locale),
        howToNode(locale),
        ...videoNodes(locale, origin),
      );
      break;
    case "pricing":
      graph.push(softwareNode(locale, origin), productNode(locale), breadcrumbNode(locale, "pricing"));
      break;
    case "faq":
      graph.push(faqNode(locale), breadcrumbNode(locale, "faq"));
      break;
    case "how":
      graph.push(howToNode(locale), breadcrumbNode(locale, "how"));
      break;
    default: {
      const exhaustive: never = page;
      return exhaustive;
    }
  }
  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

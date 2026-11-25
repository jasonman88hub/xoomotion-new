import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { pricing, withUsdPrices } from "@/lib/pricing";
import { COMPANY, CONTACT_EMAIL, FOUNDER, SITE_NAME, siteUrl } from "@/lib/site";

export function JsonLd({ locale }: { locale: Locale }) {
  const dictionary = getDictionary(locale);
  const origin = siteUrl();
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: SITE_NAME,
        legalName: COMPANY,
        url: origin,
        email: CONTACT_EMAIL,
        founder: { "@type": "Person", name: FOUNDER },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Hong Kong",
          addressCountry: "HK",
        },
      },
      {
        "@type": "SoftwareApplication",
        name: SITE_NAME,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        description: dictionary.meta.description,
        url: `${origin}/${locale}`,
        offers: pricing.plans.map((plan) => ({
          "@type": "Offer",
          name: dictionary.pricing.names[plan.id],
          price: (plan.unitAmount / 100).toFixed(2),
          priceCurrency: "USD",
          url: `${origin}/${locale}#pricing`,
          availability: "https://schema.org/InStock",
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: dictionary.faq.items.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: withUsdPrices(item.a, locale) },
        })),
      },
    ],
  };
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  );
}

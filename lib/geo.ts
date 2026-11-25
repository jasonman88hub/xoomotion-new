import { getPrisma } from "@/lib/prisma";

export type GeoPlace = { country: string | null; region: string | null; city: string | null };

function clean(value: string | null | undefined, max: number) {
  if (!value) return null;
  let text = value.trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    text = value.trim();
  }
  text = text.replace(/\s+/g, " ").slice(0, max);
  return text.length > 0 ? text : null;
}

export function readVercelGeo(header: (name: string) => string | null): GeoPlace {
  const countryRaw = clean(header("x-vercel-ip-country"), 8)?.toUpperCase() ?? null;
  const country = countryRaw && /^[A-Z]{2}$/.test(countryRaw) && countryRaw !== "XX" ? countryRaw : null;
  return {
    country,
    region: clean(header("x-vercel-ip-country-region"), 80),
    city: clean(header("x-vercel-ip-city"), 80),
  };
}

export function formatLocation(
  input: { country?: string | null; region?: string | null; city?: string | null; billingCountry?: string | null },
  unknown: string,
) {
  const country = clean(input.country, 8) || clean(input.billingCountry, 8);
  const parts = [clean(input.city, 80), clean(input.region, 80), country].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(", ") : unknown;
}

export function locationCountry(
  input: { country?: string | null; billingCountry?: string | null },
  unknown: string,
) {
  return clean(input.country, 8) || clean(input.billingCountry, 8) || unknown;
}

export async function rememberGeo(userId: string, place: GeoPlace) {
  if (!place.country && !place.region && !place.city) return;
  const prisma = getPrisma();
  if (!prisma) return;
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(place.country ? { country: place.country } : {}),
      ...(place.region ? { region: place.region } : {}),
      ...(place.city ? { city: place.city } : {}),
    },
  });
}

export async function rememberBillingCountry(userId: string, billingCountry: string | null) {
  const country = clean(billingCountry, 8)?.toUpperCase() ?? null;
  if (!country || !/^[A-Z]{2}$/.test(country)) return;
  const prisma = getPrisma();
  if (!prisma) return;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { country: true } });
  if (!user || user.country) return;
  await prisma.user.update({ where: { id: userId }, data: { country } });
}

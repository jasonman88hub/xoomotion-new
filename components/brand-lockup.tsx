import { brand } from "@/lib/brand";

const sources = {
  light: brand.lockupLight,
  dark: brand.lockupDark,
} as const;

export function BrandLockup({
  tone,
  className,
}: {
  tone: keyof typeof sources;
  className?: string;
}) {
  return (
    <img
      src={sources[tone]}
      alt="XOOMOTION"
      width={544}
      height={100}
      className={className}
    />
  );
}

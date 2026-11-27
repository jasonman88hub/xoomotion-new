import { brand, LOGO_ALT } from "@/lib/brand";

const sources = {
  light: brand.lockupLight,
  dark: brand.lockupDark,
} as const;

const wordTone = {
  light: "text-[#13288A]",
  dark: "text-[#F8F8F8]",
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
      alt={LOGO_ALT}
      width={393}
      height={100}
      className={className}
    />
  );
}

/**
 * Two-line lockup for headers. Below 360px the header is too short for both
 * lines, so the plain mark sits beside the existing XOOMOTION wordmark.
 */
export function HeaderLockup({ tone }: { tone: keyof typeof sources }) {
  return (
    <>
      <BrandLockup tone={tone} className="h-10 w-auto max-[359px]:hidden" />
      <span className="hidden items-center gap-1.5 max-[359px]:inline-flex">
        <img src={brand.mark} alt={LOGO_ALT} width={28} height={28} className="h-7 w-7" />
        <span aria-hidden="true" className={`text-sm font-semibold tracking-wide ${wordTone[tone]}`}>
          XOOMOTION
        </span>
      </span>
    </>
  );
}

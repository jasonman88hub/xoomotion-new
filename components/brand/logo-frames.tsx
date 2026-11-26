import { fitLogo } from "@/lib/brand-kit";

function Frame({
  src,
  label,
  landscape,
  logoWidth,
  logoHeight,
}: {
  src: string;
  label: string;
  landscape: boolean;
  logoWidth: number;
  logoHeight: number;
}) {
  const width = landscape ? 1920 : 1080;
  const height = landscape ? 1080 : 1920;
  const placed = fitLogo(logoWidth, logoHeight, width, height);
  const radius = Math.max(4, Math.round(placed.plateHeight * 0.22));
  return (
    <figure className="min-w-0">
      <div
        className="relative overflow-hidden rounded-xl bg-[#0F172A]"
        style={{ aspectRatio: landscape ? "16 / 9" : "9 / 16", maxHeight: landscape ? undefined : 420 }}
      >
        <div
          className="absolute flex items-center justify-center"
          style={{
            left: `${(placed.left / width) * 100}%`,
            top: `${(placed.top / height) * 100}%`,
            width: `${(placed.plateWidth / width) * 100}%`,
            height: `${(placed.plateHeight / height) * 100}%`,
            background: `rgba(255,255,255,${placed.opacity})`,
            borderRadius: `${(radius / placed.plateWidth) * 100}% / ${(radius / placed.plateHeight) * 100}%`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            className="block object-contain"
            style={{
              width: `${(placed.logoWidth / placed.plateWidth) * 100}%`,
              height: `${(placed.logoHeight / placed.plateHeight) * 100}%`,
            }}
          />
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-slate-500">{label}</figcaption>
    </figure>
  );
}

export function LogoFrames({
  src,
  wide,
  tall,
  logoWidth,
  logoHeight,
}: {
  src: string;
  wide: string;
  tall: string;
  logoWidth: number;
  logoHeight: number;
}) {
  return (
    <div className="grid items-start gap-3 sm:grid-cols-[1.4fr_0.6fr]">
      <Frame src={src} label={wide} landscape logoWidth={logoWidth} logoHeight={logoHeight} />
      <Frame src={src} label={tall} landscape={false} logoWidth={logoWidth} logoHeight={logoHeight} />
    </div>
  );
}

import type { VideoHTMLAttributes } from "react";

type DemoVideoProps = VideoHTMLAttributes<HTMLVideoElement> & {
  /** Valid on <video>; React's types only list it for img and iframe. */
  loading?: "eager" | "lazy";
};

export function DemoPlayer({
  src,
  poster,
  label,
  caption,
  orientation,
}: {
  src: string;
  poster: string;
  label: string;
  caption: string;
  orientation: "landscape" | "portrait";
}) {
  const landscape = orientation === "landscape";
  const videoProps: DemoVideoProps = {
    className: landscape
      ? "aspect-video w-full bg-[#020617]"
      : "aspect-[9/16] w-full bg-[#020617]",
    width: landscape ? 1920 : 1080,
    height: landscape ? 1080 : 1920,
    src,
    poster,
    controls: true,
    playsInline: true,
    preload: "metadata",
    loading: "lazy",
    "aria-label": label,
  };

  return (
    <figure
      className={
        landscape
          ? "overflow-hidden rounded-[28px] border border-[#D6E2F5] bg-white"
          : "mx-auto w-full max-w-[280px] overflow-hidden rounded-[28px] border border-[#D6E2F5] bg-white"
      }
    >
      <video {...videoProps}>{caption}</video>
      <figcaption className="space-y-1 bg-white px-4 py-3">
        <p className="text-sm font-semibold text-[#0B1B3F]">{label}</p>
        <p className="text-xs text-[#3D5278]">{caption}</p>
      </figcaption>
    </figure>
  );
}

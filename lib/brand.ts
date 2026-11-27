/** Same accessible name in every locale. The Chinese name stays 数字魔动. */
export const LOGO_ALT = "XOOMOTION 数字魔动";

export const brand = {
  lockupLight: "/brand/xoomotion-logo-horizontal.svg",
  lockupDark: "/brand/xoomotion-logo-horizontal-dark.svg",
  lockupLightPng: "/brand/xoomotion-logo-horizontal.png",
  lockupDarkPng: "/brand/xoomotion-logo-horizontal-dark.png",
  squareLight: "/brand/xoomotion-logo-square.svg",
  squareDark: "/brand/xoomotion-logo-square-dark.svg",
  iconLightPng: "/brand/icon-light-512.png",
  mark: "/brand/icon-light.svg",
  faviconSvg: "/brand/favicon.svg",
  faviconIco: "/brand/favicon.ico",
  appleTouchIcon: "/brand/favicon-180.png",
  manifestIcon: "/brand/favicon-512.png",
  ogImage: "/brand/og.png",
} as const;

export const ogImage = {
  url: brand.ogImage,
  width: 1200,
  height: 630,
  alt: LOGO_ALT,
} as const;

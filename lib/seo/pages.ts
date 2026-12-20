export const PUBLIC_PAGES = ["home", "how", "pricing", "faq"] as const;

export type PublicPage = (typeof PUBLIC_PAGES)[number];

export const PRIVATE_SECTIONS = [
  "dashboard",
  "admin",
  "checkout",
  "login",
  "signup",
  "magic",
  "start",
  "verify",
  "forgot",
  "reset",
] as const;

export type PrivateSection = (typeof PRIVATE_SECTIONS)[number];

export function publicPath(page: PublicPage): string {
  switch (page) {
    case "home":
      return "";
    case "how":
      return "/how";
    case "pricing":
      return "/pricing";
    case "faq":
      return "/faq";
    default: {
      const exhaustive: never = page;
      return exhaustive;
    }
  }
}

export const PRIVATE_ROBOTS_DISALLOW = [
  "/api/",
  "/sample/",
  "/*/dashboard",
  "/*/admin",
  "/*/checkout",
  "/*/login",
  "/*/signup",
  "/*/magic",
  "/*/start",
  "/*/verify",
  "/*/forgot",
  "/*/reset",
] as const;

export const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "CCBot",
  "Applebot-Extended",
  "Bytespider",
  "cohere-ai",
  "Meta-ExternalAgent",
  "Amazonbot",
] as const;

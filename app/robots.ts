import type { MetadataRoute } from "next";
import { buildRobots } from "@/lib/seo/crawl";

export default function robots(): MetadataRoute.Robots {
  return buildRobots();
}

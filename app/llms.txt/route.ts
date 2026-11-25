import { buildLlmsTxt } from "@/lib/seo/llms";

export async function GET() {
  return new Response(buildLlmsTxt(), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

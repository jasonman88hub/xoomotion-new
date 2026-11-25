import { buildLlmsFullTxt } from "@/lib/seo/llms";

export async function GET() {
  return new Response(buildLlmsFullTxt(), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

import { connection } from "next/server";
import { clientIp, consumeRate } from "@/lib/account-access";
import { answerVisitor } from "@/lib/support/chat";
import { CHAT_IP_LIMIT, CHAT_WINDOW_MS } from "@/lib/support/inquiry";

export async function POST(request: Request) {
  await connection();
  const allowed = await consumeRate(`support:chat:${clientIp((name) => request.headers.get(name))}`, CHAT_IP_LIMIT, CHAT_WINDOW_MS);
  if (!allowed) return Response.json({ error: "rate" }, { status: 429 });
  const body = (await request.json().catch(() => null)) as {
    locale?: unknown;
    page?: unknown;
    message?: unknown;
    conversationId?: unknown;
  } | null;
  const result = await answerVisitor({
    locale: typeof body?.locale === "string" ? body.locale : "",
    page: typeof body?.page === "string" ? body.page : "",
    message: typeof body?.message === "string" ? body.message : "",
    conversationId: typeof body?.conversationId === "string" ? body.conversationId : undefined,
  });
  if (!result.ok) {
    const status = result.error === "config" ? 503 : 400;
    return Response.json({ error: result.error }, { status });
  }
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      send({
        type: "meta",
        conversationId: result.turn.conversationId,
        citations: result.turn.citations,
        unsure: result.turn.unsure,
      });
      const text = result.turn.text;
      for (let index = 0; index < text.length; index += 24) {
        send({ type: "delta", text: text.slice(index, index + 24) });
      }
      send({
        type: "done",
        usage: {
          promptTokens: result.turn.usage.promptTokens,
          completionTokens: result.turn.usage.completionTokens,
          model: result.turn.usage.model,
        },
      });
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}

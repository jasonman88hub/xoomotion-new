import { readEnv } from "@/lib/env";

export type ModelUsage = { promptTokens: number; completionTokens: number; model: string };

export function supportModel() {
  return readEnv("OPENAI_MODEL") ?? "gpt-4.1";
}

export async function completeSupport(input: {
  messages: { role: "system" | "user" | "assistant"; content: string }[];
}): Promise<{ text: string } & ModelUsage> {
  const key = readEnv("OPENAI_API_KEY");
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const model = supportModel();
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 450,
      stream: true,
      stream_options: { include_usage: true },
      messages: input.messages,
    }),
  });
  if (!response.ok || !response.body) {
    throw new Error(`OpenAI status ${response.status}`);
  }
  const parsed = await readOpenAIStream(response.body);
  return { text: parsed.text, promptTokens: parsed.promptTokens, completionTokens: parsed.completionTokens, model };
}

export async function readOpenAIStream(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let promptTokens = 0;
  let completionTokens = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      const json = JSON.parse(data) as {
        choices?: { delta?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const delta = json.choices?.[0]?.delta?.content;
      if (typeof delta === "string") text += delta;
      if (json.usage) {
        promptTokens = json.usage.prompt_tokens ?? promptTokens;
        completionTokens = json.usage.completion_tokens ?? completionTokens;
      }
    }
  }
  return { text, promptTokens, completionTokens };
}

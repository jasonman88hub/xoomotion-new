import { isShowcaseMode } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/locales";
import { packLanguageNote } from "@/lib/support/articles";
import { directVisitorAnswer } from "@/lib/support/direct";
import { applyGuardrail, buildModelMessages, fallbackAnswer, injectionSignal, pack9Overclaims, supportSystemPrompt } from "@/lib/support/guard";
import { chatIssue, pagePath } from "@/lib/support/inquiry";
import { completeSupport, type ModelUsage } from "@/lib/support/openai";
import { citationsFor, ensureConversation, excerptsFor, recentMessages, retrieveArticles, saveMessage } from "@/lib/support/store";

export type ChatTurn = {
  conversationId: string;
  text: string;
  citations: { title: string; href: string }[];
  unsure: boolean;
  usage: ModelUsage;
};

export async function answerVisitor(input: {
  locale: string;
  page: string;
  message: string;
  conversationId?: string;
}): Promise<{ ok: true; turn: ChatTurn } | { ok: false; error: "locale" | "empty" | "long" | "config" }> {
  if (!isLocale(input.locale)) return { ok: false, error: "locale" };
  const issue = chatIssue(input.message);
  if (issue) return { ok: false, error: issue };
  const locale: Locale = input.locale;
  const page = pagePath(input.page);
  const message = input.message.trim();
  let conversationId: string;
  try {
    conversationId = await ensureConversation({ id: input.conversationId, locale, page });
    await saveMessage({ conversationId, role: "user", content: message });
  } catch {
    return { ok: false, error: "config" };
  }
  const articles = await retrieveArticles(locale, message, 5);
  const direct = directVisitorAnswer(locale, message);
  const citations = direct ? [] : citationsFor(locale, articles);
  const showcase = isShowcaseMode();
  const injection = injectionSignal(message);
  let text = fallbackAnswer(locale);
  let unsure = true;
  let usage: ModelUsage = { promptTokens: 0, completionTokens: 0, model: "" };
  if (direct) {
    text = direct.text;
    unsure = false;
  } else if (articles.length > 0) {
    try {
      const history = await recentMessages(conversationId, 8);
      const prior = history.slice(0, -1);
      const completion = await completeSupport({
        messages: buildModelMessages({
          system: supportSystemPrompt({ locale, showcase, injection }),
          history: prior,
          excerpts: excerptsFor(locale, articles),
          userText: message,
          locale,
          page,
        }),
      });
      const guarded = applyGuardrail(completion.text, locale);
      text = pack9Overclaims(guarded.text) ? packLanguageNote(locale) : guarded.text;
      unsure = guarded.unsure;
      usage = { promptTokens: completion.promptTokens, completionTokens: completion.completionTokens, model: completion.model };
    } catch {
      text = fallbackAnswer(locale);
      unsure = true;
    }
  }
  await saveMessage({
    conversationId,
    role: "assistant",
    content: text,
    citations,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
  });
  return { ok: true, turn: { conversationId, text, citations, unsure, usage } };
}

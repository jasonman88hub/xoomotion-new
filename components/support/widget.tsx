"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { InquiryForm } from "@/components/support/inquiry-form";
import { answerParts } from "@/lib/support/links";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";

type Citation = { title: string; href: string };
type Bubble = { role: "user" | "assistant"; text: string; citations: Citation[]; unsure: boolean };

export function SupportWidget({ locale, showcase }: { locale: Locale; showcase: boolean }) {
  const pathname = usePathname() || `/${locale}`;
  const copy = getDictionary(locale).support;
  const common = getDictionary(locale).common;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<Bubble[]>([]);
  const [conversationId, setConversationId] = useState("");
  const [leave, setLeave] = useState(false);
  const admin = pathname.includes(`/${locale}/admin`);
  const dashboard = pathname.includes(`/${locale}/dashboard`);
  const job = pathname.includes(`/${locale}/dashboard/jobs/`);
  const raise = job ? "job" : dashboard ? "tabs" : "none";
  if (admin) return null;

  async function send(preset?: string) {
    const message = (preset ?? text).trim();
    if (!message || pending) return;
    setError("");
    setPending(true);
    setText("");
    setMessages((current) => [...current, { role: "user", text: message, citations: [], unsure: false }]);
    const response = await fetch("/api/support/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ locale, page: pathname, message, conversationId }),
    });
    if (!response.ok || !response.body) {
      setPending(false);
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error === "rate" ? copy.errorRate : body?.error === "long" ? copy.errorLong : copy.errorSend);
      return;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const live = { buffer: "", text: "", citations: [] as Citation[], unsure: false };
    setMessages((current) => [...current, { role: "assistant", text: "", citations: [], unsure: false }]);
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      live.buffer += decoder.decode(value, { stream: true });
      const lines = live.buffer.split("\n");
      live.buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const event = JSON.parse(trimmed.slice(5)) as {
          type?: string;
          text?: string;
          conversationId?: string;
          citations?: Citation[];
          unsure?: boolean;
        };
        if (event.type === "meta") {
          if (event.conversationId) setConversationId(event.conversationId);
          live.citations = event.citations ?? [];
          live.unsure = Boolean(event.unsure);
        }
        if (event.type === "delta" && event.text) {
          live.text += event.text;
          const snapshot = live.text;
          const citations = live.citations;
          const unsure = live.unsure;
          setMessages((current) => {
            const next = [...current];
            const last = next.at(-1);
            if (last?.role === "assistant") next[next.length - 1] = { ...last, text: snapshot, citations, unsure };
            return next;
          });
        }
      }
    }
    setPending(false);
    if (live.unsure) setLeave(true);
  }

  return (
    <div className="support-dock" data-raise={raise} data-testid="support-dock">
      {open ? (
        <section className="support-panel" data-testid="support-panel" aria-label={copy.title}>
          <header className="flex items-start justify-between gap-3 border-b border-[#EEE] px-4 py-3">
            <div>
              <p className="text-[15px] font-normal text-[#171717]">{copy.title}</p>
              <p className="text-[13px] font-normal text-[#8A8A8A]">{copy.intro}</p>
            </div>
            <button type="button" className="text-[15px] font-normal text-[#2563EB]" onClick={() => setOpen(false)} aria-label={copy.close}>
              {copy.close}
            </button>
          </header>
          <div className="support-log" data-testid="support-log">
            {showcase ? <p className="mb-3 text-[15px] font-normal text-[#404040]">{common.comingSoonBody}</p> : null}
            {messages.map((message, index) => (
              <article key={`${message.role}-${index}`} className={message.role === "user" ? "mb-3 text-end" : "mb-3"}>
                <p className={message.role === "user" ? "inline-block rounded-[12px] bg-[#F5F5F5] px-3 py-2 text-start text-[15px] font-normal text-[#171717]" : "whitespace-pre-wrap text-[15px] font-normal leading-6 text-[#171717]"}>
                  {message.role === "assistant"
                    ? answerParts(message.text || (pending ? copy.thinking : "")).map((part, partIndex) =>
                        part.kind === "link" ? (
                          <a key={partIndex} href={part.href} className="text-[#2563EB] underline">
                            {part.text}
                          </a>
                        ) : (
                          <span key={partIndex}>{part.text}</span>
                        ),
                      )
                    : message.text}
                </p>
              </article>
            ))}
            {error ? <p className="text-[15px] text-[#B91C1C]">{error}</p> : null}
            {leave ? (
              <div className="mt-3 border-t border-[#EEE] pt-3">
                <InquiryForm locale={locale} copy={copy} page={pathname} conversationId={conversationId} />
              </div>
            ) : null}
          </div>
          <nav className="flex flex-wrap gap-2 border-t border-[#EEE] px-3 py-2" data-testid="support-suggestions" aria-label={copy.title}>
            {copy.suggestions.map((question) => (
              <button
                key={question}
                type="button"
                className="rounded-[12px] border border-[#EEE] px-2 py-1 text-start text-[13px] font-normal text-[#171717]"
                onClick={() => void send(question)}
              >
                {question}
              </button>
            ))}
          </nav>
          <form
            className="flex gap-2 border-t border-[#EEE] p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <input
              data-testid="support-input"
              value={text}
              maxLength={2000}
              onChange={(event) => setText(event.target.value)}
              placeholder={copy.placeholder}
              aria-label={copy.placeholder}
              className="h-11 min-w-0 flex-1 rounded-[12px] border border-[#EEE] px-3 text-[15px] font-normal"
            />
            <button data-testid="support-send" type="submit" className="h-11 rounded-[12px] bg-[#2563EB] px-3 text-[15px] font-normal text-white" disabled={pending}>
              {copy.send}
            </button>
          </form>
          {messages.some((message) => message.unsure) && !leave ? (
            <button type="button" data-testid="support-leave" className="px-4 pb-3 text-start text-[15px] font-normal text-[#2563EB]" onClick={() => setLeave(true)}>
              {copy.leaveMessage}
            </button>
          ) : null}
        </section>
      ) : null}
      <button type="button" className="support-launcher" data-testid="support-launcher" aria-label={copy.openChat} onClick={() => setOpen((value) => !value)}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M5 6.5h14v9H8l-3 2.5v-11.5Z" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

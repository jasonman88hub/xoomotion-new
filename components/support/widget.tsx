"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { LeadForm } from "@/components/support/lead-form";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { directVisitorAnswer } from "@/lib/support/direct";
import type { CooperationType } from "@/lib/support/lead";
import { answerParts } from "@/lib/support/links";
import { anchorIsVisible, anchorMessageIndex, scrollTopFor, stickModeAfterUserScroll, stickModeOnSend, type StickMode } from "@/lib/support/scroll";

type Citation = { title: string; href: string };
type Bubble = { role: "user" | "assistant"; text: string; citations: Citation[]; unsure: boolean; offerLead?: boolean };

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
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadCoop, setLeadCoop] = useState<CooperationType | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<StickMode>("pin-start");
  const programmaticTop = useRef<number | null>(null);
  const admin = pathname.includes(`/${locale}/admin`);
  const dashboard = pathname.includes(`/${locale}/dashboard`);
  const job = pathname.includes(`/${locale}/dashboard/jobs/`);
  const raise = job ? "job" : dashboard ? "tabs" : "none";
  const anchor = anchorMessageIndex(messages.map((message) => message.role));

  useEffect(() => {
    function onOpen(event: Event) {
      const detail = (event as CustomEvent<{ cooperation?: CooperationType }>).detail;
      setOpen(true);
      setLeadOpen(true);
      setLeadCoop(detail?.cooperation ?? null);
    }
    window.addEventListener("xoomotion:open-lead", onOpen);
    return () => window.removeEventListener("xoomotion:open-lead", onOpen);
  }, []);

  useLayoutEffect(() => {
    const el = logRef.current;
    if (!el || leadOpen) return;
    const box = readLogBox(el);
    if (!box) return;
    const top = scrollTopFor(stickRef.current, box);
    if (top === null || Math.abs(el.scrollTop - top) < 1) return;
    programmaticTop.current = top;
    el.scrollTop = top;
  }, [messages, leadOpen]);

  if (admin) return null;

  function onLogScroll() {
    const el = logRef.current;
    if (!el || leadOpen) return;
    const box = readLogBox(el);
    if (!box) return;
    const matchesProgrammatic = programmaticTop.current !== null && Math.abs(el.scrollTop - programmaticTop.current) < 2;
    if (matchesProgrammatic) {
      programmaticTop.current = null;
      return;
    }
    programmaticTop.current = null;
    const next = stickModeAfterUserScroll({
      matchesProgrammatic: false,
      distanceFromBottom: box.scrollHeight - el.scrollTop - box.clientHeight,
      anchorVisible: anchorIsVisible({ ...box, scrollTop: el.scrollTop }),
    });
    if (next) stickRef.current = next;
  }

  async function send(preset?: string) {
    const message = (preset ?? text).trim();
    if (!message || pending) return;
    stickRef.current = stickModeOnSend();
    setLeadOpen(false);
    const offerLead = directVisitorAnswer(locale, message)?.topics.includes("custom") ?? false;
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
    setMessages((current) => [...current, { role: "assistant", text: "", citations: [], unsure: false, offerLead }]);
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
            if (last?.role === "assistant") next[next.length - 1] = { ...last, text: snapshot, citations, unsure, offerLead: last.offerLead };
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
        <section className={leadOpen ? "support-panel support-panel-form" : "support-panel"} data-testid="support-panel" aria-label={copy.title}>
          <header className="support-head">
            <div className="support-head-title">
              <p className="text-[15px] font-normal leading-5 text-[#171717]">{copy.title}</p>
              <p className="support-head-intro">{copy.intro}</p>
            </div>
            <button
              type="button"
              data-testid="support-lead"
              className="support-leave"
              aria-pressed={leadOpen}
              onClick={() => {
                setLeadCoop(null);
                setLeadOpen((value) => !value);
              }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M5 6.5h14v9H8l-3 2.5v-11.5Z" strokeLinejoin="round" />
              </svg>
              <span className="support-leave-full">{copy.leaveMessage}</span>
              <span className="support-leave-short">{copy.leaveShort}</span>
            </button>
            <button type="button" className="support-head-close" onClick={() => setOpen(false)} aria-label={copy.close}>
              {copy.close}
            </button>
          </header>
          <div className={leadOpen ? "support-log support-log-form" : "support-log"} data-testid="support-log" ref={logRef} onScroll={onLogScroll}>
            {leadOpen ? (
              <LeadForm
                locale={locale}
                copy={copy}
                page={pathname}
                initialCooperation={leadCoop ? [leadCoop] : []}
                onBack={() => setLeadOpen(false)}
              />
            ) : (
              <>
                {showcase ? <p className="mb-3 text-[15px] font-normal text-[#404040]">{common.comingSoonBody}</p> : null}
                {messages.map((message, index) => (
                  <article key={`${message.role}-${index}`} className={message.role === "user" ? "mb-3 text-end" : "mb-3"} data-scroll-anchor={index === anchor ? "" : undefined}>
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
                    {message.offerLead ? (
                      <button
                        type="button"
                        data-testid="support-custom-lead"
                        className="mt-2 h-10 rounded-[12px] bg-[#2563EB] px-3 text-[15px] font-normal text-white"
                        onClick={() => {
                          setLeadCoop("enterprise");
                          setLeadOpen(true);
                        }}
                      >
                        {copy.leaveMessage}
                      </button>
                    ) : null}
                  </article>
                ))}
                {error ? <p className="text-[15px] text-[#B91C1C]">{error}</p> : null}
                {leave ? (
                  <button
                    type="button"
                    data-testid="support-unsure-lead"
                    className="mt-3 h-10 rounded-[12px] bg-[#2563EB] px-3 text-[15px] font-normal text-white"
                    onClick={() => {
                      setLeadCoop(null);
                      setLeadOpen(true);
                    }}
                  >
                    {copy.leaveMessage}
                  </button>
                ) : null}
              </>
            )}
          </div>
          {leadOpen ? null : (
          <div className="border-t border-[#EEE] px-3 py-2">
            <select
              data-testid="support-suggestions"
              aria-label={copy.suggestionsLabel}
              className="h-9 w-full rounded-[12px] border border-[#EEE] bg-white px-2 text-[13px] font-normal text-[#171717]"
              value=""
              disabled={pending}
              onChange={(event) => {
                const question = event.target.value;
                if (question) void send(question);
              }}
            >
              <option value="">{copy.suggestionsLabel}</option>
              {copy.suggestions.map((question) => (
                <option key={question} value={question}>
                  {question}
                </option>
              ))}
            </select>
          </div>
          )}
          {leadOpen ? null : (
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
          )}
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

function readLogBox(el: HTMLElement) {
  const anchor = el.querySelector<HTMLElement>("[data-scroll-anchor]");
  if (!anchor) return null;
  const elRect = el.getBoundingClientRect();
  const anchorRect = anchor.getBoundingClientRect();
  return {
    anchorTop: anchorRect.top - elRect.top + el.scrollTop,
    anchorHeight: anchorRect.height,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    scrollTop: el.scrollTop,
  };
}

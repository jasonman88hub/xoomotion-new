"use client";

import { useState, type FormEvent } from "react";
import { fill } from "@/lib/i18n/fill";
import type { SupportCopy } from "@/lib/i18n/support-copy";
import type { Locale } from "@/lib/locales";

export function InquiryForm({
  locale,
  copy,
  page,
  conversationId,
}: {
  locale: Locale;
  copy: SupportCopy;
  page: string;
  conversationId?: string;
}) {
  const [fax, setFax] = useState("");
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/support/inquiry", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        locale,
        page,
        conversationId,
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        company: String(form.get("company") ?? ""),
        topic: String(form.get("topic") ?? ""),
        message: String(form.get("message") ?? ""),
        fax,
      }),
    });
    setPending(false);
    const body = (await response.json().catch(() => null)) as { error?: string; reference?: string } | null;
    if (!response.ok || !body?.reference) {
      setError(body?.error === "rate" ? copy.errorRate : body?.error === "email" ? copy.errorEmail : body?.error === "long" ? copy.errorLong : copy.errorRequired);
      return;
    }
    setCode(body.reference);
  }

  if (code) {
    return (
      <div data-testid="support-sent">
        <p className="font-medium text-[#171717]">{copy.sentTitle}</p>
        <p className="mt-2 text-[15px] font-normal leading-6 text-[#171717]">{fill(copy.sentBody, { code })}</p>
        <a className="mt-3 inline-block text-[15px] text-[#2563EB]" href={`/${locale}/contact/lookup`}>
          {copy.lookupLink}
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3" data-testid="support-form">
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.name}
        <input name="name" required maxLength={80} className="h-11 rounded-[12px] border border-[#EEE] px-3" />
      </label>
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.email}
        <input name="email" type="email" required maxLength={200} className="h-11 rounded-[12px] border border-[#EEE] px-3" />
      </label>
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.company} <span className="text-[#8A8A8A]">({copy.optional})</span>
        <input name="company" maxLength={120} className="h-11 rounded-[12px] border border-[#EEE] px-3" />
      </label>
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.topic}
        <select name="topic" required className="h-11 rounded-[12px] border border-[#EEE] bg-white px-3" defaultValue="product">
          <option value="pricing">{copy.topicPricing}</option>
          <option value="product">{copy.topicProduct}</option>
          <option value="account">{copy.topicAccount}</option>
          <option value="other">{copy.topicOther}</option>
        </select>
      </label>
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.message}
        <textarea name="message" required maxLength={4000} rows={4} className="rounded-[12px] border border-[#EEE] px-3 py-2" />
      </label>
      <label className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        {copy.honeypot}
        <input tabIndex={-1} autoComplete="off" value={fax} onChange={(event) => setFax(event.target.value)} />
      </label>
      {error ? <p className="text-[15px] text-[#B91C1C]">{error}</p> : null}
      <button type="submit" disabled={pending} className="h-11 rounded-[12px] bg-[#2563EB] text-[15px] font-normal text-white disabled:opacity-60">
        {copy.submit}
      </button>
    </form>
  );
}

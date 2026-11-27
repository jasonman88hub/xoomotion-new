"use client";

import { useId, useState, type FormEvent } from "react";
import { COOPERATION_TYPES, cooperationCopy } from "@/lib/support/lead";
import type { SupportCopy } from "@/lib/i18n/support-copy";
import type { Locale } from "@/lib/locales";

export function LeadForm({ locale, copy, page }: { locale: Locale; copy: SupportCopy; page: string }) {
  const formId = useId();
  const [fax, setFax] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/support/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        locale,
        page,
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        company: String(form.get("company") ?? ""),
        phone: String(form.get("phone") ?? ""),
        cooperation: form.getAll("cooperation").map(String),
        message: String(form.get("message") ?? ""),
        consent: form.get("consent") === "on",
        fax,
      }),
    });
    setPending(false);
    const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!response.ok || !body?.ok) {
      setError(errorText(copy, body?.error));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div data-testid="support-lead-sent">
        <p className="font-medium text-[#171717]">{copy.leadSentTitle}</p>
        <p className="mt-2 text-[15px] font-normal leading-6 text-[#171717]">{copy.leadSentBody}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3" data-testid="support-lead-form">
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.name}
        <input name="name" required maxLength={80} autoComplete="name" className="h-11 rounded-[12px] border border-[#EEE] px-3" />
      </label>
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.company} <span className="text-[#8A8A8A]">({copy.optional})</span>
        <input name="company" maxLength={120} autoComplete="organization" className="h-11 rounded-[12px] border border-[#EEE] px-3" />
      </label>
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.email}
        <input name="email" type="email" required maxLength={200} autoComplete="email" className="h-11 rounded-[12px] border border-[#EEE] px-3" />
      </label>
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.phone} <span className="text-[#8A8A8A]">({copy.optional})</span>
        <input name="phone" type="tel" maxLength={40} autoComplete="tel" placeholder={copy.phoneHint} aria-describedby={`${formId}-phone`} className="h-11 rounded-[12px] border border-[#EEE] px-3" />
        <span id={`${formId}-phone`} className="text-[13px] text-[#8A8A8A]">
          {copy.phoneHint}
        </span>
      </label>
      <fieldset className="grid gap-2" aria-required="true">
        <legend className="text-[15px] font-normal text-[#171717]">{copy.cooperation}</legend>
        {COOPERATION_TYPES.map((type) => (
          <label key={type} className="flex items-start gap-2 text-[15px] font-normal text-[#171717]">
            <input type="checkbox" name="cooperation" value={type} className="mt-1" />
            <span>{cooperationCopy(copy, type)}</span>
          </label>
        ))}
      </fieldset>
      <label className="grid gap-1 text-[15px] font-normal text-[#171717]">
        {copy.needs}
        <textarea name="message" required maxLength={4000} rows={4} className="rounded-[12px] border border-[#EEE] px-3 py-2" />
      </label>
      <div className="flex items-start gap-2 text-[15px] font-normal leading-6 text-[#171717]">
        <input id={`${formId}-consent`} name="consent" type="checkbox" required className="mt-1" />
        <p>
          <label htmlFor={`${formId}-consent`}>{copy.consentBefore}</label>
          <a className="text-[#2563EB] underline" href={`/${locale}/privacy`}>
            {copy.privacyLink}
          </a>
          {copy.consentAfter}
        </p>
      </div>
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

function errorText(copy: SupportCopy, code: string | undefined) {
  switch (code) {
    case "rate":
      return copy.errorRate;
    case "email":
      return copy.errorEmail;
    case "long":
      return copy.errorLong;
    case "consent":
      return copy.errorConsent;
    case "cooperation":
      return copy.errorCooperation;
    case "config":
      return copy.errorSend;
    case "required":
      return copy.errorRequired;
    default:
      return copy.errorRequired;
  }
}

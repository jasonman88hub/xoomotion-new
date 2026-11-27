"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { fill } from "@/lib/i18n/fill";
import type { SupportCopy } from "@/lib/i18n/support-copy";
import type { Locale } from "@/lib/locales";
import { INQUIRY_TOPICS, type InquiryTopic } from "@/lib/support/inquiry";
import { COOPERATION_TYPES, cooperationCopy, LEAD_MESSAGE_MAX, LEAD_PHONE_MAX, topicCopy, type CooperationType } from "@/lib/support/lead";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = {
  name?: string;
  email?: string;
  phone?: string;
  cooperation?: string;
  topic?: string;
  message?: string;
  consent?: string;
  form?: string;
};

type SentLead = {
  name: string;
  email: string;
  cooperation: CooperationType[];
  reference: string;
};

export function LeadForm({
  locale,
  copy,
  page,
  onBack,
  initialCooperation = [],
  hideIntro = false,
}: {
  locale: Locale;
  copy: SupportCopy;
  page: string;
  onBack?: () => void;
  initialCooperation?: CooperationType[];
  hideIntro?: boolean;
}) {
  const formId = useId();
  const [fax, setFax] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [picked, setPicked] = useState<CooperationType[]>(initialCooperation);
  const [topic, setTopic] = useState<InquiryTopic | "">("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sent, setSent] = useState<SentLead | null>(null);
  const [pending, setPending] = useState(false);

  function toggle(type: CooperationType) {
    setPicked((current) => (current.includes(type) ? current.filter((item) => item !== type) : [...current, type]));
    setErrors((current) => ({ ...current, cooperation: undefined }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = validate(
      { name, email, phone, message, consent, cooperation: picked, topic },
      copy,
    );
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      const order = ["name", "email", "phone", "topic", "cooperation", "message", "consent"] as const;
      const first = order.find((key) => next[key]);
      if (first) document.getElementById(`${formId}-${first}`)?.focus();
      return;
    }
    setPending(true);
    const response = await fetch("/api/support/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        locale,
        page,
        name,
        email,
        company,
        phone,
        cooperation: picked,
        topic,
        message,
        consent,
        fax,
      }),
    });
    setPending(false);
    const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string; reference?: string } | null;
    if (!response.ok || !body?.ok || !body.reference) {
      setErrors(serverErrors(copy, body?.error));
      return;
    }
    setSent({ name: name.trim(), email: email.trim(), cooperation: picked, reference: body.reference });
  }

  if (sent) {
    return (
      <div className="support-lead-sent" data-testid="support-lead-sent">
        <div className="support-lead-check" aria-hidden>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M6 12.5 10 16.5 18 8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <p className="text-[18px] font-normal text-[#171717]">{copy.leadSentTitle}</p>
        <p className="text-[15px] font-normal leading-6 text-[#404040]">{copy.leadSentBody}</p>
        <div className="support-lead-summary">
          <p className="text-[15px] font-normal text-[#171717]">{sent.name}</p>
          <p className="text-[13px] font-normal text-[#404040]">{sent.email}</p>
          <p className="text-[13px] font-normal text-[#404040]">{sent.cooperation.map((type) => cooperationCopy(copy, type)).join(" · ")}</p>
          <p className="text-[13px] font-normal text-[#171717]">
            {copy.reference}: {sent.reference}
          </p>
        </div>
        <a className="text-[15px] text-[#2563EB]" href={`/${locale}/contact/lookup`}>
          {copy.lookupLink}
        </a>
        {onBack ? (
          <button type="button" className="support-lead-back" onClick={onBack}>
            {copy.leadBack}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="support-lead-form" data-testid="support-lead-form" noValidate>
      {hideIntro && !onBack ? null : (
        <div className="lead-top">
          {hideIntro ? <span /> : <p className="text-[13px] font-normal leading-5 text-[#404040]">{copy.leadIntro}</p>}
          {onBack ? (
            <button type="button" className="support-lead-back" data-testid="support-lead-back" onClick={onBack}>
              {copy.leadBack}
            </button>
          ) : null}
        </div>
      )}
      <div className="lead-grid">
        <Field id={`${formId}-name`} label={copy.name} required error={errors.name}>
          <input
            id={`${formId}-name`}
            name="name"
            value={name}
            maxLength={80}
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${formId}-name-error` : undefined}
            className={boxClass(Boolean(errors.name))}
            onChange={(event) => {
              setName(event.target.value);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
          />
        </Field>
        <Field id={`${formId}-company`} label={copy.company} optional={copy.optional}>
          <input
            id={`${formId}-company`}
            name="company"
            value={company}
            maxLength={120}
            autoComplete="organization"
            className={boxClass(false)}
            onChange={(event) => setCompany(event.target.value)}
          />
        </Field>
        <Field id={`${formId}-email`} label={copy.email} required error={errors.email}>
          <input
            id={`${formId}-email`}
            name="email"
            type="email"
            value={email}
            maxLength={200}
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? `${formId}-email-error` : undefined}
            className={boxClass(Boolean(errors.email))}
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors((current) => ({ ...current, email: undefined }));
            }}
          />
        </Field>
        <Field id={`${formId}-phone`} label={copy.phone} optional={copy.optional} hint={copy.phoneHint} error={errors.phone}>
          <input
            id={`${formId}-phone`}
            name="phone"
            type="tel"
            value={phone}
            maxLength={LEAD_PHONE_MAX}
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={[`${formId}-phone-hint`, errors.phone ? `${formId}-phone-error` : ""].filter(Boolean).join(" ")}
            className={boxClass(Boolean(errors.phone))}
            onChange={(event) => {
              setPhone(event.target.value);
              setErrors((current) => ({ ...current, phone: undefined }));
            }}
          />
        </Field>
      </div>
      <Field id={`${formId}-topic`} label={copy.topic} required error={errors.topic}>
        <select
          id={`${formId}-topic`}
          name="topic"
          value={topic}
          aria-invalid={Boolean(errors.topic)}
          aria-describedby={errors.topic ? `${formId}-topic-error` : undefined}
          className={boxClass(Boolean(errors.topic))}
          onChange={(event) => {
            const value = event.target.value;
            setTopic(value === "pricing" || value === "product" || value === "account" || value === "other" ? value : "");
            setErrors((current) => ({ ...current, topic: undefined }));
          }}
        >
          <option value="">—</option>
          {INQUIRY_TOPICS.map((item) => (
            <option key={item} value={item}>
              {topicCopy(copy, item)}
            </option>
          ))}
        </select>
      </Field>
      <fieldset className="grid gap-1.5" aria-describedby={errors.cooperation ? `${formId}-cooperation-error` : undefined}>
        <legend className="text-[13px] font-normal text-[#171717]">
          {copy.cooperation}
          <RequiredMark />
        </legend>
        <div className="lead-chips" role="group" aria-label={copy.cooperation}>
          {COOPERATION_TYPES.map((type) => {
            const on = picked.includes(type);
            return (
              <button
                key={type}
                id={type === "buy" ? `${formId}-cooperation` : undefined}
                type="button"
                className={on ? "lead-chip is-on" : "lead-chip"}
                aria-pressed={on}
                onClick={() => toggle(type)}
              >
                {cooperationCopy(copy, type)}
              </button>
            );
          })}
        </div>
        {errors.cooperation ? (
          <p id={`${formId}-cooperation-error`} className="text-[13px] leading-5 text-[#B91C1C]" role="alert">
            {errors.cooperation}
          </p>
        ) : null}
      </fieldset>
      <Field id={`${formId}-message`} label={copy.needs} required error={errors.message} grow>
        <textarea
          id={`${formId}-message`}
          name="message"
          value={message}
          maxLength={LEAD_MESSAGE_MAX}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={[`${formId}-count`, errors.message ? `${formId}-message-error` : ""].filter(Boolean).join(" ")}
          className={`${boxClass(Boolean(errors.message))} lead-needs`}
          onChange={(event) => {
            setMessage(event.target.value);
            setErrors((current) => ({ ...current, message: undefined }));
          }}
        />
        <p id={`${formId}-count`} className="text-end text-[12px] leading-4 text-[#8A8A8A]">
          <span className="sr-only">{copy.leadCount} </span>
          {fill("{used} / {max}", { used: message.length, max: LEAD_MESSAGE_MAX })}
        </p>
      </Field>
      <div className="flex items-start gap-2">
        <input
          id={`${formId}-consent`}
          name="consent"
          type="checkbox"
          checked={consent}
          aria-invalid={Boolean(errors.consent)}
          aria-describedby={errors.consent ? `${formId}-consent-error` : undefined}
          className="mt-1"
          onChange={(event) => {
            setConsent(event.target.checked);
            setErrors((current) => ({ ...current, consent: undefined }));
          }}
        />
        <div>
          <label htmlFor={`${formId}-consent`} className="text-[13px] font-normal leading-5 text-[#171717]">
            <span className="text-[#B91C1C]" aria-hidden>
              *{" "}
            </span>
            {copy.consentBefore}
            <a className="text-[#2563EB] underline" href={`/${locale}/privacy`}>
              {copy.privacyLink}
            </a>
            {copy.consentAfter}
          </label>
          {errors.consent ? (
            <p id={`${formId}-consent-error`} className="text-[13px] leading-5 text-[#B91C1C]" role="alert">
              {errors.consent}
            </p>
          ) : null}
        </div>
      </div>
      <label className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        {copy.honeypot}
        <input tabIndex={-1} autoComplete="off" value={fax} onChange={(event) => setFax(event.target.value)} />
      </label>
      {errors.form ? (
        <p className="text-[13px] text-[#B91C1C]" role="alert">
          {errors.form}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="support-lead-submit">
        {copy.submit}
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  required,
  optional,
  hint,
  error,
  grow,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  optional?: string;
  hint?: string;
  error?: string;
  grow?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={grow ? "lead-grow" : "grid content-start gap-1"}>
      <label htmlFor={id} className="text-[13px] font-normal leading-4 text-[#171717]">
        {label}
        {required ? <RequiredMark /> : null}
        {optional ? <span className="text-[#8A8A8A]"> ({optional})</span> : null}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-[12px] leading-4 text-[#8A8A8A]">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[13px] leading-5 text-[#B91C1C]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function RequiredMark() {
  return (
    <span className="text-[#B91C1C]" aria-hidden>
      {" "}
      *
    </span>
  );
}

function boxClass(invalid: boolean) {
  return invalid ? "lead-box is-invalid" : "lead-box";
}

function validate(
  input: { name: string; email: string; phone: string; message: string; consent: boolean; cooperation: CooperationType[]; topic: InquiryTopic | "" },
  copy: SupportCopy,
): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.name.trim()) errors.name = copy.errorRequired;
  if (!input.email.trim() || !EMAIL.test(input.email.trim().toLowerCase())) errors.email = copy.errorEmail;
  if (input.phone.trim().length > LEAD_PHONE_MAX) errors.phone = copy.errorLong;
  if (!input.topic) errors.topic = copy.errorRequired;
  if (input.cooperation.length === 0) errors.cooperation = copy.errorCooperation;
  if (!input.message.trim()) errors.message = copy.errorRequired;
  else if (input.message.trim().length > LEAD_MESSAGE_MAX) errors.message = copy.errorLong;
  if (!input.consent) errors.consent = copy.errorConsent;
  return errors;
}

function serverErrors(copy: SupportCopy, code: string | undefined): FieldErrors {
  switch (code) {
    case "email":
      return { email: copy.errorEmail };
    case "cooperation":
      return { cooperation: copy.errorCooperation };
    case "topic":
      return { topic: copy.errorRequired };
    case "consent":
      return { consent: copy.errorConsent };
    case "long":
      return { message: copy.errorLong };
    case "rate":
      return { form: copy.errorRate };
    case "config":
      return { form: copy.errorSend };
    case "required":
      return { name: copy.errorRequired };
    default:
      return { form: copy.errorRequired };
  }
}

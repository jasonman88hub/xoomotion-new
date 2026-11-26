import { fill } from "@/lib/i18n/fill";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";

/** English and Simplified Chinese, plus the visitor's locale when it is neither. */
export function ThinSourcePrompt({ locale, have, need }: { locale: Locale; have: number; need: number }) {
  const studio = getDictionary(locale).studio;
  const english = getDictionary("en").studio;
  const chinese = getDictionary("zh-CN").studio;
  const values = { have, need };
  const extra = locale !== "en" && locale !== "zh-CN";
  return (
    <section role="alert" className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-slate-800">
      <h2 className="font-display text-xl font-semibold text-slate-900">{studio.thinTitle}</h2>
      <p className="mt-3 text-sm leading-6">{fill(english.thinBody, values)}</p>
      <p className="mt-2 text-sm leading-6">{fill(chinese.thinBody, values)}</p>
      {extra ? <p className="mt-2 text-sm leading-6">{fill(studio.thinBody, values)}</p> : null}
      <p className="mt-3 text-sm font-medium leading-6 text-slate-900">{studio.thinAsk}</p>
    </section>
  );
}

import { localeSwitchPath, LOCALES, nativeName, type Locale } from "@/lib/locales";

export function LanguageMenu({
  locale,
  path = "",
  label,
  tone = "light",
}: {
  locale: Locale;
  path?: string;
  label: string;
  tone?: "light" | "dark";
}) {
  const light = tone === "light";
  return (
    <details className="relative w-fit">
      <summary
        className={
          light
            ? "flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm text-slate-800"
            : "flex cursor-pointer list-none items-center gap-1 rounded-full border border-white/30 bg-white/10 px-3 py-1.5 text-sm text-white"
        }
        aria-label={label}
      >
        <span lang={locale}>{nativeName(locale)}</span>
        <span aria-hidden="true" className="text-xs">
          ▾
        </span>
      </summary>
      <ul
        className="absolute end-0 z-40 mt-2 max-h-[70vh] w-56 overflow-auto rounded-2xl border border-[#E2E8F0] bg-white p-1 text-sm text-slate-900 shadow-lg"
        aria-label={label}
      >
        {LOCALES.map((item) => (
          <li key={item}>
            <a
              href={localeSwitchPath(item, path)}
              hrefLang={item}
              lang={item}
              aria-current={item === locale ? "true" : undefined}
              className={
                item === locale
                  ? "flex min-h-11 items-center rounded-xl bg-[#0F172A] px-3 text-white"
                  : "flex min-h-11 items-center rounded-xl px-3 hover:bg-slate-100"
              }
            >
              {nativeName(item)}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

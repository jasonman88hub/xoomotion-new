import { Button } from "@/components/ui/button";
import type { NarrationStyle } from "@/lib/script/types";

const order: NarrationStyle[] = ["professional", "friendly", "storytelling"];

const summaryScript = `
const form = document.getElementById("style-form");
const cost = document.getElementById("style-cost");
const button = document.getElementById("style-confirm");
const buy = document.getElementById("style-buy");
if (form && cost && button) {
  const fill = (template, count) => template.replaceAll("{count}", String(count)).replaceAll("{credits}", cost.dataset.credits || "0");
  const render = () => {
    const locked = cost.dataset.locked === "1";
    const selected = locked
      ? ["professional"]
      : [...form.querySelectorAll('input[name="styles"]:checked')].map((node) => node.value);
    const count = selected.length;
    const credits = Number(cost.dataset.credits || "0");
    let p1 = Number(cost.dataset.pack1 || "0");
    let p3 = Number(cost.dataset.pack3 || "0");
    let p6 = Number(cost.dataset.pack6 || "0");
    const rank = { pack1: 1, pack3: 3, pack6: 6 };
    const musicRank = rank[cost.dataset.musicTier] || 1;
    let affordable = true;
    for (const style of selected) {
      const need = Math.max(musicRank, style === "professional" ? 1 : 3);
      if (need >= 6) {
        if (p6 < 1) affordable = false;
        else p6 -= 1;
      } else if (need >= 3) {
        if (p3 > 0) p3 -= 1;
        else if (p6 > 0) p6 -= 1;
        else affordable = false;
      } else if (p1 > 0) p1 -= 1;
      else if (p3 > 0) p3 -= 1;
      else if (p6 > 0) p6 -= 1;
      else affordable = false;
    }
    const blocked = count > 0 && !affordable;
    const template = count > 1 ? cost.dataset.many : count === 1 ? cost.dataset.one : cost.dataset.none;
    cost.textContent = blocked ? fill(cost.dataset.short || "", count) : fill(template || "", count);
    button.disabled = count === 0 || blocked;
    if (buy) buy.hidden = !blocked;
  };
  form.addEventListener("change", render);
  render();
}
`;

function LockMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 0 1 6 0v3H9Z"
      />
    </svg>
  );
}

export function StylePicker({
  locale,
  jobId,
  credits,
  balances,
  musicTier,
  stylesLocked,
  labels,
}: {
  locale: string;
  jobId: string;
  credits: number;
  balances: { pack1: number; pack3: number; pack6: number };
  musicTier: "pack1" | "pack3" | "pack6";
  stylesLocked: boolean;
  labels: {
    title: string;
    intro: string;
    names: Record<NarrationStyle, string>;
    bodies: Record<NarrationStyle, string>;
    cost: string;
    costOne: string;
    none: string;
    confirm: string;
    short: string;
    buy: string;
    upgrade: string;
  };
}) {
  return (
    <form id="style-form" action={`/api/jobs/${jobId}/styles`} method="post">
      <input type="hidden" name="locale" value={locale} />
      <h1 className="font-display text-4xl font-semibold text-slate-900">{labels.title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{labels.intro}</p>
      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
        {stylesLocked ? <input type="hidden" name="styles" value="professional" /> : null}
        {order.map((style) => {
          const lockedCard = stylesLocked && style !== "professional";
          if (lockedCard) {
            return (
              <div key={style} className="rounded-2xl border border-[#E2E8F0] bg-white p-3 opacity-60">
                <img
                  src={`/api/jobs/${jobId}/preview?style=${style}`}
                  alt={labels.names[style]}
                  className="aspect-video w-40 max-w-full rounded-lg bg-[#EFF6FF] object-cover grayscale"
                />
                <div className="mt-3 flex items-start justify-between gap-3 px-1">
                  <div>
                    <p className="font-display text-xl font-semibold text-slate-900">{labels.names[style]}</p>
                    <p className="mt-1 text-sm text-slate-600">{labels.bodies[style]}</p>
                  </div>
                  <span className="mt-1 text-[#1D4ED8]" title={labels.upgrade}>
                    <LockMark />
                  </span>
                </div>
                <a href={`/${locale}#pricing`} title={labels.upgrade} className="mt-3 inline-flex items-center gap-1 px-1 text-xs font-medium text-[#2563EB] underline">
                  <LockMark />
                  {labels.upgrade}
                </a>
              </div>
            );
          }
          return (
          <label
            key={style}
            className={
              stylesLocked
                ? "rounded-2xl border-2 border-[#2563EB] bg-white p-3"
                : "group cursor-pointer rounded-2xl border border-[#E2E8F0] bg-white p-3 has-[:checked]:border-2 has-[:checked]:border-[#2563EB]"
            }
          >
            {stylesLocked ? null : <input type="checkbox" name="styles" value={style} className="sr-only" />}
            <img
              src={`/api/jobs/${jobId}/preview?style=${style}`}
              alt={labels.names[style]}
              className="aspect-video w-40 max-w-full rounded-lg bg-[#EFF6FF] object-cover"
            />
            <div className="mt-3 flex items-start justify-between gap-3 px-1 pb-1">
              <div>
                <p className="font-display text-xl font-semibold text-slate-900">{labels.names[style]}</p>
                <p className="mt-1 text-sm text-slate-600">{labels.bodies[style]}</p>
              </div>
              {stylesLocked ? (
                <span className="mt-1 grid h-5 w-5 place-items-center rounded-full bg-[#2563EB] text-[11px] text-white">✓</span>
              ) : (
                <>
                  <span className="mt-1 hidden h-5 w-5 place-items-center rounded-full bg-[#2563EB] text-[11px] text-white group-has-[:checked]:grid">
                    ✓
                  </span>
                  <span className="mt-1 grid h-5 w-5 place-items-center rounded-full border border-[#BFDBFE] group-has-[:checked]:hidden" />
                </>
              )}
            </div>
          </label>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#BFDBFE] bg-white px-5 py-4">
        <p
          id="style-cost"
          className="text-sm font-medium text-slate-800"
          data-credits={String(credits)}
          data-pack1={String(balances.pack1)}
          data-pack3={String(balances.pack3)}
          data-pack6={String(balances.pack6)}
          data-music-tier={musicTier}
          data-locked={stylesLocked ? "1" : "0"}
          data-none={labels.none}
          data-one={labels.costOne}
          data-many={labels.cost}
          data-short={labels.short}
        >
          {labels.none}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button id="style-buy" asChild variant="outline" hidden={credits > 0}>
            <a href={`/${locale}/dashboard#packs`}>{labels.buy}</a>
          </Button>
          <Button id="style-confirm" type="submit" disabled>
            {labels.confirm}
          </Button>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: summaryScript }} />
    </form>
  );
}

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
    const count = form.querySelectorAll('input[name="styles"]:checked').length;
    const credits = Number(cost.dataset.credits || "0");
    const blocked = cost.dataset.blocked === "1" || count > credits;
    const template = count > 1 ? cost.dataset.many : count === 1 ? cost.dataset.one : cost.dataset.none;
    cost.textContent = blocked && count > 0 ? fill(cost.dataset.short || "", count) : fill(template || "", count);
    button.disabled = count === 0 || blocked;
    if (buy) buy.hidden = !blocked;
  };
  form.addEventListener("change", render);
  render();
}
`;

export function StylePicker({
  locale,
  jobId,
  credits,
  blocked,
  labels,
}: {
  locale: string;
  jobId: string;
  credits: number;
  blocked: boolean;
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
  };
}) {
  return (
    <form id="style-form" action={`/api/jobs/${jobId}/styles`} method="post">
      <input type="hidden" name="locale" value={locale} />
      <h1 className="font-display text-4xl font-semibold text-slate-900">{labels.title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{labels.intro}</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {order.map((style) => (
          <label
            key={style}
            className="group cursor-pointer rounded-2xl border border-[#E2E8F0] bg-white p-3 has-[:checked]:border-2 has-[:checked]:border-[#2563EB]"
          >
            <input type="checkbox" name="styles" value={style} className="sr-only" />
            <img
              src={`/api/jobs/${jobId}/preview?style=${style}`}
              alt={labels.names[style]}
              className="aspect-video w-full rounded-xl bg-[#EFF6FF] object-cover"
            />
            <div className="mt-3 flex items-start justify-between gap-3 px-1 pb-1">
              <div>
                <p className="font-display text-xl font-semibold text-slate-900">{labels.names[style]}</p>
                <p className="mt-1 text-sm text-slate-600">{labels.bodies[style]}</p>
              </div>
              <span className="mt-1 hidden h-5 w-5 place-items-center rounded-full bg-[#2563EB] text-[11px] text-white group-has-[:checked]:grid">
                ✓
              </span>
              <span className="mt-1 grid h-5 w-5 place-items-center rounded-full border border-[#BFDBFE] group-has-[:checked]:hidden" />
            </div>
          </label>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#BFDBFE] bg-white px-5 py-4">
        <p
          id="style-cost"
          className="text-sm font-medium text-slate-800"
          data-credits={String(credits)}
          data-blocked={blocked ? "1" : "0"}
          data-none={labels.none}
          data-one={labels.costOne}
          data-many={labels.cost}
          data-short={labels.short}
        >
          {blocked ? labels.short.replaceAll("{count}", "1").replaceAll("{credits}", String(credits)) : labels.none}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button id="style-buy" asChild variant="outline" hidden={!blocked}>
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

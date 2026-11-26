"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { durationBand, estimateScriptSeconds } from "@/lib/duration";
import { MAX_VIDEO_SECONDS } from "@/lib/pricing";
import type { StoredScript } from "@/lib/script/types";

export function ScriptEditor({
  locale,
  jobId,
  script,
  canRender,
  maxSeconds = MAX_VIDEO_SECONDS,
  labels,
}: {
  locale: string;
  jobId: string;
  script: StoredScript;
  canRender: boolean;
  maxSeconds?: number;
  labels: {
    scene: string;
    narration: string;
    caption: string;
    focus: string;
    endCard: string;
    headline: string;
    url: string;
    contact: string;
    save: string;
    render: string;
    duration: string;
    tooLong: string;
    noCredits: string;
    languageNames: Record<string, string>;
  };
}) {
  const [versions, setVersions] = useState(script.versions);
  const [endUrl, setEndUrl] = useState(script.versions[0]?.endCard.url ?? "");
  const [endContact, setEndContact] = useState(script.versions[0]?.endCard.contact ?? "");
  const seconds = useMemo(() => {
    const next = {
      ...script,
      versions: versions.map((version) => ({
        ...version,
        endCard: { ...version.endCard, url: endUrl || version.endCard.url, contact: endContact || version.endCard.contact },
      })),
    };
    return Math.ceil(estimateScriptSeconds(next));
  }, [script, versions, endUrl, endContact]);
  const allowedMax = durationBand(maxSeconds).allowedMax;
  const tooLong = seconds > allowedMax;
  const width = Math.min(100, Math.round((seconds / allowedMax) * 100));

  return (
    <form className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <input type="hidden" name="locale" value={locale} />
      <div className="grid gap-6">
        {versions.map((version, versionIndex) => (
          <section key={version.language} className="grid gap-4">
            <h2 className="font-display text-2xl font-semibold text-slate-900">
              {version.title} · {labels.languageNames[version.language] ?? version.language}
            </h2>
            {version.scenes.map((scene, index) => (
              <div key={scene.id} className="grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
                <p className="text-xs font-semibold tracking-[0.16em] text-[#2563EB] uppercase">
                  {labels.scene.replace("{n}", String(index + 1).padStart(2, "0"))}
                </p>
                <Label htmlFor={`${version.language}-${index}-narration`}>{labels.narration}</Label>
                <Textarea
                  id={`${version.language}-${index}-narration`}
                  name={`narration__${version.language}__${index}`}
                  value={scene.narration}
                  required
                  onChange={(event) => {
                    const value = event.target.value;
                    setVersions((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === versionIndex
                          ? {
                              ...item,
                              scenes: item.scenes.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, narration: value } : row,
                              ),
                            }
                          : item,
                      ),
                    );
                  }}
                />
                <Label htmlFor={`${version.language}-${index}-caption`}>{labels.caption}</Label>
                <Input
                  id={`${version.language}-${index}-caption`}
                  name={`caption__${version.language}__${index}`}
                  value={scene.caption}
                  required
                  onChange={(event) => {
                    const value = event.target.value;
                    setVersions((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === versionIndex
                          ? {
                              ...item,
                              scenes: item.scenes.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, caption: value } : row,
                              ),
                            }
                          : item,
                      ),
                    );
                  }}
                />
                <Label htmlFor={`${version.language}-${index}-focus`}>{labels.focus}</Label>
                <Input
                  id={`${version.language}-${index}-focus`}
                  name={`focus__${version.language}__${index}`}
                  value={scene.focusText ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    setVersions((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === versionIndex
                          ? {
                              ...item,
                              scenes: item.scenes.map((row, rowIndex) =>
                                rowIndex === index ? { ...row, focusText: value } : row,
                              ),
                            }
                          : item,
                      ),
                    );
                  }}
                />
              </div>
            ))}
            <Label htmlFor={`headline-${version.language}`}>{labels.headline}</Label>
            <Input
              id={`headline-${version.language}`}
              name={`headline__${version.language}`}
              value={version.endCard.headline}
              onChange={(event) => {
                const value = event.target.value;
                setVersions((current) =>
                  current.map((item, itemIndex) =>
                    itemIndex === versionIndex ? { ...item, endCard: { ...item.endCard, headline: value } } : item,
                  ),
                );
              }}
            />
          </section>
        ))}
        <section className="grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="font-display text-2xl font-semibold text-slate-900">{labels.endCard}</h2>
          <Label htmlFor="end-url">{labels.url}</Label>
          <Input id="end-url" name="endUrl" value={endUrl} onChange={(event) => setEndUrl(event.target.value)} />
          <Label htmlFor="end-contact">{labels.contact}</Label>
          <Input
            id="end-contact"
            name="endContact"
            value={endContact}
            onChange={(event) => setEndContact(event.target.value)}
          />
        </section>
      </div>
      <aside className="h-fit rounded-2xl border border-[#BFDBFE] bg-white p-5 lg:sticky lg:top-20">
        <p className="text-xs font-semibold tracking-[0.16em] text-[#2563EB] uppercase">{labels.duration.split("{")[0]?.trim() || "Duration"}</p>
        <p className={tooLong ? "mt-3 font-display text-4xl font-semibold text-rose-600" : "mt-3 font-display text-4xl font-semibold text-slate-900"}>
          {seconds}s
        </p>
        <p className="text-sm text-slate-500">/ {allowedMax}s</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#EFF6FF]">
          <div className={tooLong ? "h-full rounded-full bg-rose-500" : "h-full rounded-full bg-[#2563EB]"} style={{ width: `${width}%` }} />
        </div>
        <p className="mt-3 text-sm text-slate-600">
          {tooLong ? labels.tooLong.replace("{seconds}", String(seconds)) : labels.duration.replace("{seconds}", String(seconds))}
        </p>
        {!canRender ? <p className="mt-3 text-sm text-[#1D4ED8]">{labels.noCredits}</p> : null}
        <div className="mt-5 grid gap-2">
          <Button type="submit" variant="outline" className="w-full" formAction={`/api/jobs/${jobId}/script`}>
            {labels.save}
          </Button>
          <Button type="submit" className="w-full" formAction={`/api/jobs/${jobId}/render`} disabled={tooLong || !canRender}>
            {labels.render}
          </Button>
        </div>
      </aside>
    </form>
  );
}

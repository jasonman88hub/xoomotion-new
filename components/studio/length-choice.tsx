"use client";

import { longVideoCopy } from "@/lib/long-video-copy";

export function LengthChoice({ locale, minutes }: { locale: string; minutes: number[] }) {
  if (minutes.length === 0) return null;
  const copy = longVideoCopy(locale);
  return (
    <fieldset className="grid gap-2 text-sm">
      <legend className="font-medium text-slate-800">{copy.choice}</legend>
      <p className="text-slate-600">{copy.hint}</p>
      <select name="targetMinutes" defaultValue="" aria-label={copy.choice} className="h-11 max-w-xs rounded-xl border border-[#E2E8F0] bg-white px-3">
        <option value="">{copy.pack}</option>
        {minutes.map((minute) => (
          <option key={minute} value={minute}>
            {minute} min
          </option>
        ))}
      </select>
    </fieldset>
  );
}

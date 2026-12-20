"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const ACTIVE = new Set(["draft", "browsing", "reading", "queued", "rendering"]);

export function JobStatusWatch({
  jobId,
  status,
  progress,
  progressLabel,
}: {
  jobId: string;
  status: string;
  progress?: number;
  progressLabel?: string;
}) {
  const router = useRouter();
  const [polledProgress, setPolledProgress] = useState<number | null>(null);
  const liveProgress = polledProgress ?? progress ?? 0;

  useEffect(() => {
    if (!ACTIVE.has(status)) return;
    let cancelled = false;

    async function tick() {
      try {
        const response = await fetch(`/api/jobs/${jobId}/status`, { cache: "no-store" });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as { status?: string; progress?: number };
        if (typeof data.progress === "number") setPolledProgress(data.progress);
        if (data.status && data.status !== status) router.refresh();
      } catch {
        // Keep the current screen. The next tick tries again.
      }
    }

    const timer = window.setInterval(() => {
      void tick();
    }, 4000);
    void tick();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [jobId, router, status]);

  if (typeof progress !== "number" || !progressLabel) return null;
  return (
    <>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EFF6FF]">
        <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${Math.max(liveProgress, 8)}%` }} />
      </div>
      <p className="mt-3 text-lg font-semibold text-slate-900">{progressLabel.replace("{progress}", String(liveProgress))}</p>
    </>
  );
}

import type { PublishCopy } from "@/lib/publish-flow";

export function CoverForm({
  locale,
  jobId,
  next,
  copy,
}: {
  locale: string;
  jobId: string;
  next: string;
  copy: PublishCopy;
}) {
  return (
    <form
      action={`/api/jobs/${jobId}/cover`}
      method="post"
      encType="multipart/form-data"
      className="mt-4 grid gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
    >
      <p className="text-sm font-medium text-slate-900">{copy.replaceCover}</p>
      <p className="text-sm text-slate-600">{copy.coverHint}</p>
      <label className="text-sm text-slate-700">
        {copy.coverLogo}
        <input className="mt-1 block w-full text-sm" type="file" name="logo" accept="image/png,image/jpeg,image/svg+xml,.png,.jpg,.jpeg,.svg" />
      </label>
      <label className="text-sm text-slate-700">
        {copy.coverImage}
        <input className="mt-1 block w-full text-sm" type="file" name="cover" accept="image/png,image/jpeg,.png,.jpg,.jpeg" />
      </label>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      <button type="submit" className="w-fit rounded-full bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
        {copy.replaceCover}
      </button>
    </form>
  );
}

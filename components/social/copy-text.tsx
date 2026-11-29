"use client";

export function CopyText({ label, value }: { label: string; value: string }) {
  return (
    <button
      type="button"
      className="rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-sm text-slate-700"
      onClick={() => {
        void navigator.clipboard.writeText(value);
      }}
    >
      {label}
    </button>
  );
}

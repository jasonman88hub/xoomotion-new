"use client";

export function OpenLeadButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      data-testid="faq-custom-lead"
      className="mt-3 inline-flex h-10 items-center rounded-[12px] bg-[#2563EB] px-3 text-sm font-normal text-white"
      onClick={() => window.dispatchEvent(new CustomEvent("xoomotion:open-lead", { detail: { cooperation: "enterprise" } }))}
    >
      {label}
    </button>
  );
}

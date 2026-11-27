import { Suspense } from "react";
import { connection } from "next/server";
import { SupportWidget } from "@/components/support/widget";
import { isShowcaseMode } from "@/lib/env";
import type { Locale } from "@/lib/locales";

export function SupportSlot({ locale }: { locale: Locale }) {
  return (
    <Suspense fallback={null}>
      <SupportGate locale={locale} />
    </Suspense>
  );
}

async function SupportGate({ locale }: { locale: Locale }) {
  await connection();
  return <SupportWidget locale={locale} showcase={isShowcaseMode()} />;
}

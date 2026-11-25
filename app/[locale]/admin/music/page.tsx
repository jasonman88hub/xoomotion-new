import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, requireAdmin } from "@/lib/office";
import { isSuperAdmin } from "@/lib/roles";
import { getPrisma } from "@/lib/prisma";

export default function AdminMusicPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Music params={params} />
    </Suspense>
  );
}

async function Music({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const tracks = await getPrisma()!.musicTrack.findMany({ orderBy: { id: "asc" } });
  const mood: Record<string, string> = {
    tech: dictionary.office.musicTech,
    warm: dictionary.office.musicWarm,
    corporate: dictionary.office.musicCorporate,
  };
  return (
    <AppShell locale={locale} path="/admin/music" section="admin" name={displayName(gate.user)} email={gate.user.email} isAdmin superadmin={isSuperAdmin(gate.user)}>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.admin.musicTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.admin.musicIntro}</p>
      {tracks.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">{dictionary.admin.empty}</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">{dictionary.admin.musicMood}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.musicLibrary}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.musicLicense}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.musicProof}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.musicDuration}</th>
                <th className="px-4 py-3 font-medium">{dictionary.admin.musicFile}</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((track) => (
                <tr key={track.id} className="border-b border-[#F1F5F9] last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{mood[track.mood] ?? track.title}</p>
                    <p className="text-xs text-slate-500">{track.mood}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{track.sourceLibrary}</td>
                  <td className="px-4 py-3 text-slate-700">{track.licenseType}</td>
                  <td className="px-4 py-3">
                    <a className="text-[#1D4ED8] underline" href={track.licenseUrl}>
                      {dictionary.admin.musicProof}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{track.durationSec}s</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{track.fileKey}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
import Link from "next/link";
import { CopyText } from "@/components/social/copy-text";
import { Button } from "@/components/ui/button";
import { platformLabel } from "@/lib/social/labels";
import { buildPublishPack } from "@/lib/social/publish-pack";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { contentHash } from "@/lib/social/hash";
import type { SocialPage } from "@/lib/social/page-data";
import { postWhen } from "@/lib/social/page-data";
import { monthGrid, utcToEasternLocal, type CalendarCell } from "@/lib/social/time";
import type { SocialChannel, SocialPost, SocialStatus } from "@/lib/social/types";

type ReadyPage = Extract<SocialPage, { state: "ready" }>;

export function SocialFrame({
  locale,
  section,
  children,
}: {
  locale: string;
  section: "schedule" | "audit";
  children: React.ReactNode;
}) {
  const items = [
    { href: `/${locale}/admin/social`, label: "Calendar", section: "schedule" as const },
    { href: `/${locale}/admin/social/audit`, label: "Audit log", section: "audit" as const },
  ];
  return (
    <>
      <nav className="flex flex-wrap gap-1.5" aria-label="Social scheduling">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={
              item.section === section
                ? "rounded-full bg-[#2563EB] px-2.5 py-1 text-sm font-medium text-white"
                : "rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-sm text-slate-700"
            }
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="mt-4">{children}</div>
    </>
  );
}

export function SocialBanner({ page }: { page: ReadyPage }) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-3">
      <article className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <p className="text-sm text-slate-500">Mode</p>
        <p className="mt-1 font-medium text-slate-900">{page.runtime.sandbox ? "Sandbox only" : "Live refused"}</p>
        <p className="mt-1 text-xs text-slate-500">Adapters validate and stop. No platform call is made.</p>
      </article>
      <article className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <p className="text-sm text-slate-500">Publish switch</p>
        <p className="mt-1 font-medium text-slate-900">{page.runtime.publishEnabled ? "On" : "Off"}</p>
        <p className="mt-1 text-xs text-slate-500">Off unless SOCIAL_PUBLISH_ENABLED is the exact string true.</p>
      </article>
      <article className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <p className="text-sm text-slate-500">Approval</p>
        <p className="mt-1 font-medium text-slate-900">Two-factor not registered</p>
        <p className="mt-1 text-xs text-slate-500">A superadmin session still cannot schedule until a check from the last 5 minutes.</p>
      </article>
    </div>
  );
}

export function SocialNotice({ code }: { code?: string }) {
  const text = noticeText(code);
  if (!text) return null;
  return <p className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm text-slate-700">{text}</p>;
}

export function ChannelBoard({ page }: { page: ReadyPage }) {
  return (
    <section className="mt-6">
      <h2 className="font-display text-xl font-semibold text-slate-900">{page.brandName} accounts</h2>
      <p className="mt-1 text-sm text-slate-600">Placeholders only. Every connected account is not authorized, and none store a token.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {page.channels.map((channel) => (
          <article key={channel.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-medium text-slate-900">{platformLabel(channel.platform)}</h3>
                <p className="text-sm text-slate-600">{channel.handle || (channel.kind === "manual" ? "Manual" : "API")}</p>
              </div>
              <StatusPill tone={channel.accountStatus === "needs_fb_page" ? "warn" : "muted"}>{accountLabel(channel)}</StatusPill>
            </div>
            <dl className="mt-3 space-y-1 text-xs text-slate-500">
              <div>Auth: Not authorized</div>
              <div>{channelDetail(channel)}</div>
              {channel.externalId ? <div>Organization id {channel.externalId}</div> : null}
              {channel.externalUrl ? (
                <div>
                  <a className="underline" href={channel.externalUrl}>
                    {channel.externalUrl.replace("https://", "")}
                  </a>
                </div>
              ) : null}
            </dl>
          </article>
        ))}
        {page.absent.map((item) => (
          <article key={item.platform} className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white p-4">
            <h3 className="font-medium text-slate-900">{item.label}</h3>
            <p className="mt-2 text-sm text-slate-600">{item.reason}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ManualQueue({ locale, posts, channels }: { locale: string; posts: SocialPost[]; channels: SocialChannel[] }) {
  const rows = posts.flatMap((post) =>
    post.targets
      .filter((target) => target.status === "awaiting_manual_publish" || target.status === "platform_draft_created")
      .map((target) => ({
        post,
        target,
        channel: channels.find((item) => item.id === target.channelId),
      })),
  );
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-semibold text-slate-900">待人工发布</h2>
      <p className="mt-1 text-sm text-slate-600">Waiting for a person to publish. The worker does not call a platform for these channels.</p>
      {rows.length === 0 ? <p className="mt-3 text-sm text-slate-600">The queue is empty.</p> : null}
      <ul className="mt-3 grid gap-3">
        {rows.map(({ post, target, channel }) => (
          <li key={`${post.id}-${target.channelId}`} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <p className="font-medium text-slate-900">{post.title}</p>
            <p className="text-sm text-slate-600">{channel ? platformLabel(channel.platform) : target.channelId}</p>
            <p className="mt-1 text-xs text-slate-500">{target.status === "platform_draft_created" ? "Draft box created" : "Awaiting a person"}</p>
            <Link href={`/${locale}/admin/social/posts/${post.id}`} className="mt-2 inline-block text-sm text-[#1D4ED8] underline">
              Open the publish pack
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PublishPackPanel({ locale, post, approved }: { locale: string; post: SocialPost; approved: boolean }) {
  const pack = buildPublishPack(post, approved && post.contentHash ? [{ contentHash: post.contentHash }] : []);
  const waiting = post.targets.filter((target) => target.status === "awaiting_manual_publish" || target.status === "platform_draft_created");
  if (pack.locked) {
    return <p className="mt-4 text-sm text-slate-600">The publish pack stays locked until a superadmin approves with two-factor.</p>;
  }
  return (
    <section className="mt-6 max-w-3xl rounded-2xl border border-[#E2E8F0] bg-white p-4">
      <h2 className="font-medium text-slate-900">Publish pack</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyText label="Copy caption" value={pack.caption} />
        <CopyText label="Copy hashtags" value={pack.hashtags} />
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {pack.downloads.length === 0 ? <li className="text-slate-500">No video or cover is attached.</li> : null}
        {pack.downloads.map((item) => (
          <li key={item.label}>
            {item.href ? (
              <a className="text-[#1D4ED8] underline" href={item.href}>
                {item.label}
              </a>
            ) : (
              <span className="text-slate-600">{item.label}</span>
            )}
          </li>
        ))}
      </ul>
      {waiting.map((target) => (
        <form key={target.channelId} method="post" action="/api/admin/social" className="mt-4 grid gap-2 border-t border-[#E2E8F0] pt-3">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="next" value={`/${locale}/admin/social/posts/${post.id}`} />
          <input type="hidden" name="postId" value={post.id} />
          <input type="hidden" name="channelId" value={target.channelId} />
          <Label htmlFor={`publishedUrl-${target.channelId}`}>Public URL</Label>
          <Input id={`publishedUrl-${target.channelId}`} name="publishedUrl" type="url" required placeholder="https://" />
          <Button type="submit" name="action" value="record_published_url" size="sm" className="w-fit">
            Mark published
          </Button>
        </form>
      ))}
    </section>
  );
}

export function SocialCalendar({ locale, month, posts }: { locale: string; month: string; posts: SocialPost[] }) {
  const cells = monthGrid(month);
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-semibold text-slate-900">Calendar · {month}</h2>
      <p className="mt-1 text-sm text-slate-600">Times are Eastern. A draft on the calendar is not a scheduled post.</p>
      <div className="mt-3 overflow-x-auto">
        <div className="grid min-w-[720px] grid-cols-7 gap-1">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div key={day} className="px-2 py-1 text-xs font-medium text-slate-500">
              {day}
            </div>
          ))}
          {cells.map((cell) => (
            <CalendarDay key={cell.key} cell={cell} locale={locale} posts={posts} />
          ))}
        </div>
      </div>
    </section>
  );
}

function CalendarDay({ cell, locale, posts }: { cell: CalendarCell; locale: string; posts: SocialPost[] }) {
  if (cell.outside) return <div className="min-h-24 rounded-xl bg-slate-50" />;
  const dayPosts = posts.filter((post) => easternDay(post) === cell.key);
  return (
    <div className="min-h-24 rounded-xl border border-[#E2E8F0] bg-white p-2">
      <p className="text-xs text-slate-500">{cell.day}</p>
      <ul className="mt-1 space-y-1">
        {dayPosts.map((post) => (
          <li key={post.id}>
            <Link href={`/${locale}/admin/social/posts/${post.id}`} className="block truncate text-xs text-[#1D4ED8] underline">
              {post.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function easternDay(post: SocialPost) {
  return utcToEasternLocal(postWhen(post)).slice(0, 10);
}

export function PostList({ locale, posts, channels }: { locale: string; posts: SocialPost[]; channels: SocialChannel[] }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-semibold text-slate-900">Posts</h2>
      {posts.length === 0 ? <p className="mt-2 text-sm text-slate-600">No drafts yet. A finished video creates one, or add one below.</p> : null}
      <div className="mt-3 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium">Title</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">When (ET)</th>
              <th className="px-3 py-2 font-medium">Channels</th>
            </tr>
          </thead>
          <tbody>
            {posts.map((post) => (
              <tr key={post.id} className="border-b border-[#E2E8F0] last:border-0">
                <td className="px-3 py-2">
                  <Link href={`/${locale}/admin/social/posts/${post.id}`} className="font-medium text-[#1D4ED8] underline">
                    {post.title}
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <StatusPill tone={statusTone(post.status)}>{statusLabel(post.status)}</StatusPill>
                </td>
                <td className="px-3 py-2 text-slate-600">{utcToEasternLocal(postWhen(post)).replace("T", " ") || "—"}</td>
                <td className="px-3 py-2 text-slate-600">{channelNames(post, channels)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function DraftEditor({
  locale,
  post,
  channels,
}: {
  locale: string;
  post: SocialPost | null;
  channels: SocialChannel[];
}) {
  const selected = new Set(post?.targets.map((target) => target.channelId) ?? []);
  const when = post ? utcToEasternLocal(post.proposedScheduledAt ?? "") : "";
  return (
    <form method="post" action="/api/admin/social" className="mt-6 grid max-w-3xl gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={post ? `/${locale}/admin/social/posts/${post.id}` : `/${locale}/admin/social`} />
      {post ? <input type="hidden" name="postId" value={post.id} /> : null}
      <input type="hidden" name="media" value={JSON.stringify(post?.media ?? [])} />
      <div>
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required maxLength={200} defaultValue={post?.title ?? ""} className="mt-2" />
      </div>
      <div>
        <Label htmlFor="body">Text</Label>
        <Textarea id="body" name="body" required maxLength={8000} defaultValue={post?.body ?? ""} className="mt-2" />
      </div>
      <div>
        <Label htmlFor="proposedAt">Proposed time (Eastern)</Label>
        <Input id="proposedAt" name="proposedAt" type="datetime-local" defaultValue={when} className="mt-2 max-w-xs" />
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-slate-900">Channels</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {channels.map((channel) => {
            const blocked = channel.accountStatus === "needs_fb_page";
            return (
              <label key={channel.id} className="flex items-start gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  name="channelId"
                  value={channel.id}
                  defaultChecked={selected.has(channel.id)}
                  disabled={blocked}
                  className="mt-1"
                />
                <span>
                  {channel.label} · {channel.handle}
                  {blocked ? " · needs a Facebook Page" : channel.paused ? " · paused" : ""}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {post && post.media.length > 0 ? (
        <p className="text-xs text-slate-500">Attached files: {post.media.map((item) => item.r2Key).join(", ")}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="action" value={post ? "save" : "create"} size="sm">
          {post ? "Save draft" : "Create draft"}
        </Button>
        {post?.status === "draft" ? (
          <Button type="submit" name="action" value="request_approval" size="sm" variant="outline">
            Submit for approval
          </Button>
        ) : null}
        {post ? (
          <Link href={`/${locale}/admin/social/posts/${post.id}/approval`} className="inline-flex h-9 items-center px-3 text-sm text-[#1D4ED8] underline">
            Approval view
          </Link>
        ) : null}
      </div>
    </form>
  );
}

export function ApprovalView({ locale, post, approvals }: { locale: string; post: SocialPost; approvals: number }) {
  const preview =
    post.proposedScheduledAt || post.scheduledAt
      ? contentHash({
          title: post.title,
          body: post.body,
          scheduledAt: post.scheduledAt ?? post.proposedScheduledAt ?? "",
          media: post.media,
          targets: post.targets,
        })
      : null;
  return (
    <div className="mt-6 grid max-w-3xl gap-4">
      <article className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-2xl font-semibold text-slate-900">{post.title}</h2>
          <StatusPill tone={statusTone(post.status)}>{statusLabel(post.status)}</StatusPill>
        </div>
        <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{post.body}</p>
        <dl className="mt-4 space-y-1 text-sm text-slate-600">
          <div>Proposed time (ET): {utcToEasternLocal(post.proposedScheduledAt ?? "").replace("T", " ") || "Not set"}</div>
          <div>Locked hash: {post.contentHash ?? "Not locked"}</div>
          <div>Hash approval would lock: {preview ?? "Set a time first"}</div>
          <div>Approval records: {approvals}</div>
        </dl>
      </article>
      <form method="post" action="/api/admin/social" className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={`/${locale}/admin/social/posts/${post.id}/approval`} />
        <input type="hidden" name="postId" value={post.id} />
        <h3 className="font-medium text-slate-900">Approve and schedule</h3>
        <p className="mt-2 text-sm text-slate-600">
          This needs a signed-in superadmin and a two-factor check from the last 5 minutes. Two-factor is not registered in this build, so the server will leave the post unscheduled.
        </p>
        <Button type="submit" name="action" value="approve" size="sm" className="mt-4">
          Approve and schedule
        </Button>
      </form>
    </div>
  );
}

export function AuditTable({ audits }: { audits: ReadyPage["audits"] }) {
  return (
    <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-[#E2E8F0] text-slate-500">
          <tr>
            <th className="px-3 py-2 font-medium">When (ET)</th>
            <th className="px-3 py-2 font-medium">Who</th>
            <th className="px-3 py-2 font-medium">Action</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Detail</th>
          </tr>
        </thead>
        <tbody>
          {audits.map((row) => (
            <tr key={row.id} className="border-b border-[#E2E8F0] last:border-0">
              <td className="px-3 py-2 text-slate-600">{utcToEasternLocal(row.createdAt).replace("T", " ")}</td>
              <td className="px-3 py-2">
                {row.actorKind} · {row.actorId}
              </td>
              <td className="px-3 py-2">{row.action}</td>
              <td className="px-3 py-2 text-slate-600">
                {row.fromStatus || "—"} → {row.toStatus || "—"}
              </td>
              <td className="px-3 py-2 text-slate-600">{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {audits.length === 0 ? <p className="px-3 py-4 text-sm text-slate-600">No audit rows yet.</p> : null}
    </div>
  );
}

export function SocialEmpty({ state }: { state: "empty" | "missing_table" | "unconfigured" }) {
  if (state === "unconfigured") return null;
  const text =
    state === "missing_table"
      ? "The social tables are not in this database yet. Apply the social scheduling migration before using the page."
      : "XOOER is not in this database yet. Seed the pilot brand locally. This page does not write to a remote database.";
  return <p className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm text-slate-700">{text}</p>;
}

function channelNames(post: SocialPost, channels: SocialChannel[]) {
  const names = post.targets.map((target) => channels.find((channel) => channel.id === target.channelId)?.label ?? target.channelId);
  return names.length > 0 ? names.join(", ") : "—";
}

function accountLabel(channel: SocialChannel) {
  if (channel.accountStatus === "needs_fb_page") return "Needs a Facebook Page";
  return "Not authorized";
}

function channelDetail(channel: SocialChannel) {
  if (channel.platform === "tiktok") return "Inbox upload. A person publishes in the TikTok app. Channel is paused.";
  if (channel.paused) return "Paused. Sandbox will not deliver until a later confirmation.";
  return "Sandbox only.";
}

function statusLabel(status: SocialStatus) {
  switch (status) {
    case "draft":
      return "Draft";
    case "pending_approval":
      return "Pending approval";
    case "scheduled":
      return "Approved and scheduled";
    case "publishing":
      return "Publishing";
    case "published":
      return "Published in sandbox";
    case "failed":
      return "Failed";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

function statusTone(status: SocialStatus): "muted" | "warn" | "good" {
  switch (status) {
    case "draft":
    case "publishing":
      return "muted";
    case "pending_approval":
    case "failed":
      return "warn";
    case "scheduled":
    case "published":
      return "good";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

function StatusPill({ children, tone }: { children: React.ReactNode; tone: "muted" | "warn" | "good" }) {
  const color =
    tone === "warn" ? "bg-amber-50 text-amber-800" : tone === "good" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700";
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{children}</span>;
}

function noticeText(code: string | undefined) {
  switch (code) {
    case undefined:
    case "":
      return null;
    case "saved":
      return "Draft saved. It is not scheduled.";
    case "pending":
      return "Submitted for approval. It is not scheduled.";
    case "scheduled":
      return "Approved. The publish switch still defaults off, and sandbox does not call a platform.";
    case "missing_two_factor":
      return "Approval stayed closed. Two-factor is not registered.";
    case "stale_two_factor":
      return "That two-factor check is older than 5 minutes. The post was not scheduled.";
    case "forbidden":
      return "That action is refused.";
    case "invalid":
      return "Check the title, text, and time.";
    case "locked":
      return "That post can no longer be edited.";
    case "wrong_state":
      return "The post is not in the right state for that action.";
    case "unavailable":
      return "XOOER is not available in this database.";
    case "url_saved":
      return "The public URL was saved on that target.";
    case "missing_published_url":
      return "Paste a public http or https URL before marking the target published.";
    case "approval_required":
      return "That target cannot be marked published without an approval record.";
    default:
      return null;
  }
}

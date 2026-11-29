import assert from "node:assert/strict";
import { test } from "node:test";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { en } from "@/lib/i18n/en";
import { LOCALES } from "@/lib/locales";
import { outreachExportResponse, outreachPostResponse, runOutreachPost, type OutreachOps } from "@/lib/outreach/api";
import {
  adminDenial,
  adminNavIds,
  changeUserRole,
  isAdmin,
  isSuperAdmin,
  requireAdminApi,
  requireSuperAdminApi,
  roleChangeResponse,
  roleLabel,
  superAdminDenial,
  type RoleStore,
} from "@/lib/roles";

const ACTIONS = ["settings", "import", "lead", "crawl", "create", "save", "start", "pause"] as const;

function actionForm(action: string) {
  const form = new FormData();
  form.set("locale", "en");
  form.set("action", action);
  form.set("next", "/en/admin/outreach/crawls");
  form.set("seeds", "https://example.com");
  form.set("campaignId", "camp_1");
  form.set("confirm", "yes");
  return form;
}

function trackingOps(log: string[]): OutreachOps {
  return {
    saveOutreachSettings: async () => {
      log.push("settings");
      return "saved";
    },
    importOutreachLeads: async () => {
      log.push("import");
      return { error: null, added: 2 };
    },
    markLead: async () => {
      log.push("lead");
      return "saved";
    },
    queueCrawl: async () => {
      log.push("crawl");
      return "queued";
    },
    createCampaign: async () => {
      log.push("create");
      return { error: null, id: "camp_1" };
    },
    saveCampaign: async () => {
      log.push("save");
      return "saved";
    },
    setCampaignSending: async (_form, sending) => {
      log.push(sending ? "start" : "pause");
      return sending ? "started" : "paused";
    },
  };
}

function memoryRoles(rows: { id: string; role: string }[]) {
  const users = new Map(rows.map((row) => [row.id, { ...row }]));
  const calls: string[] = [];
  const store: RoleStore = {
    async findUser(id) {
      calls.push(`find:${id}`);
      const user = users.get(id);
      return user ? { ...user } : null;
    },
    async countOtherSuperadmins(userId) {
      calls.push(`count:${userId}`);
      return [...users.values()].filter((user) => user.role === "superadmin" && user.id !== userId).length;
    },
    async setRole(id, role) {
      calls.push(`set:${id}:${role}`);
      const user = users.get(id);
      if (!user) throw new Error("missing");
      user.role = role;
    },
  };
  return { users, calls, store };
}

test("customer and admin get 403 on outreach and crawl APIs and superadmin gets 200", async () => {
  const request = new Request("http://127.0.0.1/api/admin/outreach/export");
  let reads = 0;
  const loadLeads = async () => {
    reads += 1;
    return [
      {
        company: "Acme",
        domain: "acme.test",
        email: "a@acme.test",
        sourceUrl: "https://acme.test",
        title: "Acme",
        snippet: "Hi",
        status: "new",
        personal: false,
        mxOk: true,
      },
    ];
  };

  for (const role of ["customer", "admin"] as const) {
    const user = { id: role, role };
    assert.equal(isSuperAdmin(user), false);
    assert.equal((await outreachExportResponse(user, request, loadLeads)).status, 403);
    for (const action of ACTIONS) {
      const log: string[] = [];
      const result = await runOutreachPost(user, actionForm(action), trackingOps(log));
      assert.equal(result.status, 403, action);
      assert.equal(outreachPostResponse(result).status, 403, action);
      assert.deepEqual(log, [], action);
    }
  }
  assert.equal(reads, 0);

  const superadmin = { id: "root", role: "superadmin" };
  const exported = await outreachExportResponse(superadmin, request, loadLeads);
  assert.equal(exported.status, 200);
  assert.match(await exported.text(), /a@acme\.test/);
  assert.equal(reads, 1);

  for (const action of ACTIONS) {
    const log: string[] = [];
    const result = await runOutreachPost(superadmin, actionForm(action), trackingOps(log));
    assert.equal(result.status, 200, action);
    assert.equal(log.length, 1, action);
    const http = outreachPostResponse(result);
    assert.equal(http.status, 303, action);
    if (result.status === 200 && action === "crawl") {
      assert.match(result.redirect, /notice=queued/);
      assert.match(http.headers.get("location") ?? "", /\/en\/admin\/outreach\/crawls/);
    }
  }
});

test("role change is superadmin-only and keeps the last system admin", async () => {
  const form = new FormData();
  form.set("locale", "en");
  form.set("userId", "member");

  for (const role of ["customer", "admin"] as const) {
    const memory = memoryRoles([
      { id: role, role },
      { id: "member", role: "customer" },
    ]);
    const result = await changeUserRole({ actor: { id: role, role }, userId: "member", role: "superadmin" }, memory.store);
    assert.equal(result.status, 403);
    assert.equal(roleChangeResponse(result, form).status, 403);
    assert.deepEqual(memory.calls, []);
    assert.equal(memory.users.get("member")?.role, "customer");
  }

  const promoted = memoryRoles([
    { id: "root", role: "superadmin" },
    { id: "member", role: "customer" },
  ]);
  const granted = await changeUserRole(
    { actor: { id: "root", role: "superadmin" }, userId: "member", role: "admin" },
    promoted.store,
  );
  assert.equal(granted.status, 200);
  assert.equal(promoted.users.get("member")?.role, "admin");
  assert.equal(roleChangeResponse(granted, form).status, 303);

  const alone = memoryRoles([{ id: "root", role: "superadmin" }]);
  const blocked = await changeUserRole(
    { actor: { id: "root", role: "superadmin" }, userId: "root", role: "admin" },
    alone.store,
  );
  assert.equal(blocked.status, 400);
  if (blocked.status === 400) assert.equal(blocked.reason, "last");
  assert.equal(alone.users.get("root")?.role, "superadmin");
  assert.match(roleChangeResponse(blocked, form).headers.get("location") ?? "", /error=last/);

  const pair = memoryRoles([
    { id: "root", role: "superadmin" },
    { id: "other", role: "superadmin" },
  ]);
  const steppedDown = await changeUserRole(
    { actor: { id: "root", role: "superadmin" }, userId: "root", role: "customer" },
    pair.store,
  );
  assert.equal(steppedDown.status, 200);
  assert.equal(pair.users.get("root")?.role, "customer");
  assert.equal(pair.users.get("other")?.role, "superadmin");

  const invalid = await changeUserRole(
    { actor: { id: "root", role: "superadmin" }, userId: "member", role: "owner" },
    memoryRoles([{ id: "root", role: "superadmin" }]).store,
  );
  assert.equal(invalid.status, 400);
  if (invalid.status === 400) assert.equal(invalid.reason, "invalid");
});

test("superadmin keeps admin access and outreach stays out of the admin nav otherwise", () => {
  assert.equal(isAdmin({ role: "customer" }), false);
  assert.equal(isAdmin({ role: "admin" }), true);
  assert.equal(isAdmin({ role: "superadmin" }), true);
  assert.equal(isAdmin(null), false);
  assert.equal(isSuperAdmin({ role: "admin" }), false);
  assert.equal(requireAdminApi({ role: "superadmin" }), null);
  assert.equal(requireAdminApi({ role: "customer" })?.status, 403);
  assert.equal(requireSuperAdminApi({ role: "admin" })?.status, 403);
  assert.equal(requireSuperAdminApi({ role: "customer" })?.status, 403);
  assert.equal(requireSuperAdminApi(null)?.status, 403);
  assert.equal(requireSuperAdminApi({ role: "superadmin" }), null);

  assert.equal(adminDenial(null), "login");
  assert.equal(adminDenial({ role: "customer" }), "dashboard");
  assert.equal(adminDenial({ role: "admin" }), null);
  assert.equal(adminDenial({ role: "superadmin" }), null);
  assert.equal(superAdminDenial(null), "login");
  assert.equal(superAdminDenial({ role: "customer" }), "dashboard");
  assert.equal(superAdminDenial({ role: "admin" }), "admin");
  assert.equal(superAdminDenial({ role: "superadmin" }), null);

  assert.deepEqual(adminNavIds(false), ["overview", "orders", "users", "jobs", "music", "insights", "kb", "inquiries", "leads"]);
  assert.equal(adminNavIds(true).includes("outreach"), true);
  assert.equal(adminNavIds(true).includes("social"), true);
  assert.equal(adminNavIds(false).includes("social"), false);
  assert.equal(roleLabel("superadmin", en.admin), en.admin.roleSuperAdmin);
  assert.equal(roleLabel("admin", en.admin), en.admin.roleAdmin);
  assert.equal(roleLabel("customer", en.admin), en.admin.roleCustomer);
});

test("role copy is translated in every locale", () => {
  for (const locale of LOCALES) {
    const copy = getDictionary(locale).admin;
    assert.equal(copy.roleSuperAdmin.length > 0, true);
    assert.equal(copy.roleChangeIntro.length > 0, true);
    assert.equal(copy.roleLastSuperAdmin.length > 0, true);
    if (locale !== "en") {
      assert.notEqual(copy.roleSuperAdmin, en.admin.roleSuperAdmin, locale);
      assert.notEqual(copy.roleChangeIntro, en.admin.roleChangeIntro, locale);
      assert.notEqual(copy.roleLastSuperAdmin, en.admin.roleLastSuperAdmin, locale);
    }
  }
});

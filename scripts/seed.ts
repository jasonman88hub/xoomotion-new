import { hashPassword } from "@/lib/auth";
import { createDraftJob } from "@/lib/jobs";
import { getPrisma } from "@/lib/prisma";
import { musicCatalog } from "@/lib/music";
import { draftWithTemplate } from "@/lib/script/template";
import { loadEnv } from "@/scripts/load-env";

function daysAgo(days: number) {
  return new Date(Date.now() - days * 86400000);
}

function scriptFor(title: string) {
  const version = draftWithTemplate({
    sourceType: "url",
    language: "en",
    style: "professional",
    outline: {
      url: "https://example.com",
      title,
      description: "A short product film.",
      headings: [title, "The point", "The close"],
    },
  });
  return JSON.stringify({ provider: "template", versions: [version] });
}

loadEnv();

async function main() {
  const prisma = getPrisma();
  if (!prisma) {
    console.log("DATABASE_URL is not set. Skipping seed.");
    return;
  }
  const email = "demo@xoomotion.test";
  const demo = await prisma.user.upsert({
    where: { email },
    update: {
      name: "Mina Chen",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 5,
      role: "customer",
    },
    create: {
      email,
      name: "Mina Chen",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 5,
      role: "customer",
      tier: "pro",
      customBranding: true,
    },
  });
  const admin = await prisma.user.upsert({
    where: { email: "admin@xoomotion.test" },
    update: { role: "superadmin", name: "Jason Wan", passwordHash: hashPassword("Xoomotion-admin-1") },
    create: {
      email: "admin@xoomotion.test",
      name: "Jason Wan",
      passwordHash: hashPassword("Xoomotion-admin-1"),
      credits: 0,
      role: "superadmin",
    },
  });
  const ken = await prisma.user.upsert({
    where: { email: "ken@kin.studio" },
    update: { name: "Ken Ito", credits: 2, role: "customer", createdAt: daysAgo(12) },
    create: {
      email: "ken@kin.studio",
      name: "Ken Ito",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 2,
      role: "customer",
      createdAt: daysAgo(12),
    },
  });
  const priya = await prisma.user.upsert({
    where: { email: "priya@harbor.test" },
    update: { name: "Priya Shah", credits: 6, role: "customer", createdAt: daysAgo(4) },
    create: {
      email: "priya@harbor.test",
      name: "Priya Shah",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 6,
      role: "customer",
      createdAt: daysAgo(4),
    },
  });
  await prisma.job.deleteMany({ where: { userId: demo.id, status: "choosing" } });
  const draft = await createDraftJob({
    userId: demo.id,
    sourceType: "url",
    sourceUrl: "https://northline.example",
    languages: ["en"],
    voice: "avery",
    outline: {
      url: "https://northline.example",
      title: "Northline",
      description: "A light that follows your work.",
      headings: ["Northline", "Locked beam", "No glare"],
    },
  });
  await prisma.job.deleteMany({
    where: {
      userId: demo.id,
      sourceUrl: { in: ["https://harbor.example", "https://kin.example/cut", "https://field.example", "https://launch.example"] },
    },
  });
  const samples = [
    {
      title: "Harbor pricing",
      sourceUrl: "https://harbor.example",
      status: "script_ready",
      style: "professional",
      voice: "avery",
      musicId: "tech",
      progress: 0,
      scriptJson: scriptFor("Harbor pricing"),
    },
    {
      title: "KIN cut",
      sourceUrl: "https://kin.example/cut",
      status: "rendering",
      style: "friendly",
      voice: "jordan",
      musicId: "warm",
      progress: 64,
      scriptJson: scriptFor("KIN cut"),
      log: "00:01 Claimed the job\n00:06 Opened the page\n00:14 Captured four scenes\n00:22 Speaking the narration",
    },
    {
      title: "Field notes",
      sourceUrl: "https://field.example",
      status: "failed",
      style: "storytelling",
      voice: "lin",
      musicId: "corporate",
      progress: 18,
      scriptJson: scriptFor("Field notes"),
      error: "The page did not finish loading.",
      log: "00:01 Claimed the job\n00:08 Opened the page\n00:12 The page did not finish loading",
    },
    {
      title: "Launch deck",
      sourceUrl: "https://launch.example",
      status: "draft",
      style: null,
      voice: "chen",
      musicId: "none",
      progress: 0,
      sourceType: "upload",
    },
  ] as const;
  for (const sample of samples) {
    await prisma.job.create({
      data: {
        userId: demo.id,
        title: sample.title,
        sourceType: "sourceType" in sample ? sample.sourceType : "url",
        sourceUrl: sample.sourceUrl,
        languages: JSON.stringify(["en"]),
        voice: sample.voice,
        style: sample.style,
        musicId: sample.musicId,
        status: sample.status,
        progress: sample.progress,
        scriptJson: "scriptJson" in sample ? sample.scriptJson : null,
        log: "log" in sample ? sample.log : null,
        error: "error" in sample ? sample.error : null,
        creditCharged: sample.status === "rendering" || sample.status === "failed",
      },
    });
  }
  await prisma.job.deleteMany({ where: { sourceUrl: "https://kin.example" } });
  await prisma.job.create({
    data: {
      userId: ken.id,
      title: "KIN product film",
      sourceType: "url",
      sourceUrl: "https://kin.example",
      languages: JSON.stringify(["en"]),
      voice: "jordan",
      style: "storytelling",
      musicId: "warm",
      status: "queued",
      progress: 0,
      scriptJson: scriptFor("KIN product film"),
      creditCharged: true,
      log: "00:00 Waiting for a render slot",
    },
  });
  const packs = [
    { id: "seed_mina_0", user: demo, planId: "pack3", amount: 2490, days: 0 },
    { id: "seed_ken_1", user: ken, planId: "pack1", amount: 990, days: 1 },
    { id: "seed_priya_3", user: priya, planId: "pack6", amount: 3990, days: 3 },
    { id: "seed_mina_6", user: demo, planId: "pack3", amount: 2490, days: 6 },
    { id: "seed_ken_11", user: ken, planId: "pack1", amount: 990, days: 11 },
  ];
  for (const pack of packs) {
    const when = daysAgo(pack.days);
    await prisma.order.upsert({
      where: { stripeCheckoutSessionId: pack.id },
      update: {
        paidAt: when,
        createdAt: when,
        status: "paid",
        amount: pack.amount,
        planId: pack.planId,
        stripePaymentIntentId: `pi_${pack.id}`,
      },
      create: {
        userId: pack.user.id,
        email: pack.user.email,
        planId: pack.planId,
        amount: pack.amount,
        currency: "usd",
        status: "paid",
        videosGranted: pack.planId === "pack6" ? 6 : pack.planId === "pack3" ? 3 : 1,
        stripeCheckoutSessionId: pack.id,
        stripePaymentIntentId: `pi_${pack.id}`,
        paidAt: when,
        createdAt: when,
      },
    });
  }
  const refundedWhen = daysAgo(2);
  const refunded = await prisma.order.upsert({
    where: { stripeCheckoutSessionId: "seed_priya_refund" },
    update: {
      status: "refunded",
      amount: 2490,
      planId: "pack3",
      videosGranted: 3,
      refundShortfall: 2,
      refundReason: "Customer asked to undo a pack they had already started.",
      refundedAt: refundedWhen,
      stripePaymentIntentId: "pi_seed_priya_refund",
      stripeRefundId: "re_seed_priya_refund",
      paidAt: refundedWhen,
      createdAt: refundedWhen,
    },
    create: {
      userId: priya.id,
      email: priya.email,
      planId: "pack3",
      amount: 2490,
      currency: "usd",
      status: "refunded",
      videosGranted: 3,
      refundShortfall: 2,
      refundReason: "Customer asked to undo a pack they had already started.",
      refundedAt: refundedWhen,
      stripeCheckoutSessionId: "seed_priya_refund",
      stripePaymentIntentId: "pi_seed_priya_refund",
      stripeRefundId: "re_seed_priya_refund",
      paidAt: refundedWhen,
      createdAt: refundedWhen,
    },
  });
  await prisma.creditLedger.deleteMany({ where: { orderId: refunded.id, reason: "refund" } });
  await prisma.creditLedger.create({
    data: {
      userId: priya.id,
      delta: -1,
      tier: "pack3",
      reason: "refund",
      note: "Removed 1. Shortfall 2. Customer asked to undo a pack they had already started.",
      orderId: refunded.id,
      actorId: admin.id,
    },
  });
  await prisma.user.upsert({
    where: { email: "paused@xoomotion.test" },
    update: {
      name: "Paused Account",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      role: "customer",
      disabled: true,
      disabledAt: daysAgo(1),
    },
    create: {
      email: "paused@xoomotion.test",
      name: "Paused Account",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 1,
      role: "customer",
      disabled: true,
      disabledAt: daysAgo(1),
    },
  });
  for (const track of musicCatalog) {
    await prisma.musicTrack.upsert({
      where: { id: track.id },
      update: {
        mood: track.mood,
        title: track.title,
        sourceLibrary: track.sourceLibrary,
        licenseType: track.licenseType,
        licenseUrl: track.licenseUrl,
        durationSec: track.durationSec,
        fileKey: track.fileKey,
      },
      create: {
        id: track.id,
        mood: track.mood,
        title: track.title,
        sourceLibrary: track.sourceLibrary,
        licenseType: track.licenseType,
        licenseUrl: track.licenseUrl,
        durationSec: track.durationSec,
        fileKey: track.fileKey,
      },
    });
  }
  await prisma.creditLedger.deleteMany({ where: { userId: demo.id } });
  await prisma.creditLedger.create({
    data: { userId: demo.id, delta: 3, tier: "pack3", reason: "seed" },
  });
  await prisma.creditLedger.create({
    data: {
      userId: demo.id,
      delta: 2,
      tier: "pack3",
      reason: "admin_adjust",
      note: "Replaced a failed Harbor capture.",
      actorId: admin.id,
    },
  });
  const tierUsers = [
    { email: "starter@xoomotion.test", name: "Starter Lane", tier: "pack1", credits: 2 },
    { email: "plus@xoomotion.test", name: "Plus Lane", tier: "pack3", credits: 3 },
    { email: "studio@xoomotion.test", name: "Studio Lane", tier: "pack6", credits: 6 },
  ] as const;
  for (const persona of tierUsers) {
    const person = await prisma.user.upsert({
      where: { email: persona.email },
      update: {
        name: persona.name,
        passwordHash: hashPassword("Xoomotion-demo-1"),
        credits: persona.credits,
        role: "customer",
      },
      create: {
        email: persona.email,
        name: persona.name,
        passwordHash: hashPassword("Xoomotion-demo-1"),
        credits: persona.credits,
        role: "customer",
      },
    });
    await prisma.creditLedger.deleteMany({ where: { userId: person.id } });
    await prisma.creditLedger.create({
      data: { userId: person.id, delta: persona.credits, tier: persona.tier, reason: "seed" },
    });
    await prisma.job.deleteMany({ where: { userId: person.id, status: "choosing" } });
    const personaDraft = await createDraftJob({
      userId: person.id,
      sourceType: "url",
      sourceUrl: "https://northline.example",
      languages: ["en"],
      voice: "avery",
      musicId: "tech",
      outline: {
        url: "https://northline.example",
        title: "Northline",
        description: "A light that follows your work.",
        headings: ["Northline", "Locked beam", "No glare"],
      },
    });
    console.log(`Tier fixture ${persona.email} style job ${personaDraft.id}.`);
  }
  console.log(`Seeded demo@xoomotion.test (password Xoomotion-demo-1) with 5 credits. Style picker job ${draft.id}.`);
  console.log("Seeded admin@xoomotion.test as superadmin (password Xoomotion-admin-1).");
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

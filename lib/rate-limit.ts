import { getPrisma } from "@/lib/prisma";
import type { PrismaClient } from "@prisma/client";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_PAIR_LIMIT = 10;
export const LOGIN_IP_LIMIT = 50;
export const RATE_PRUNE_ODDS = 0.02;

export type RateSlot = { bucket: string; limit: number; windowMs: number };

export type RateStore = {
  consume(slots: RateSlot[], now?: number): Promise<boolean>;
  count(bucket: string, windowMs: number, now?: number): Promise<number>;
  clear(bucket: string): Promise<void>;
  prune(olderThan: number): Promise<number>;
};

type RateRow = { bucket: string; at: number };

/** In-memory store. Calls are serialized so concurrent consumes cannot pass the cap. */
export function memoryRateStore(): RateStore {
  const rows: RateRow[] = [];
  let tail: Promise<unknown> = Promise.resolve();
  function lock<T>(fn: () => T | Promise<T>): Promise<T> {
    const run = tail.then(fn, fn);
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }
  return {
    consume(slots, now = Date.now()) {
      return lock(() => {
        for (const slot of slots) {
          const since = now - slot.windowMs;
          const count = rows.filter((row) => row.bucket === slot.bucket && row.at >= since).length;
          if (count >= slot.limit) return false;
        }
        for (const slot of slots) rows.push({ bucket: slot.bucket, at: now });
        return true;
      });
    },
    count(bucket, windowMs, now = Date.now()) {
      return lock(() => rows.filter((row) => row.bucket === bucket && row.at >= now - windowMs).length);
    },
    clear(bucket) {
      return lock(() => {
        for (let index = rows.length - 1; index >= 0; index -= 1) {
          if (rows[index]?.bucket === bucket) rows.splice(index, 1);
        }
      });
    },
    prune(olderThan) {
      return lock(() => {
        const before = rows.length;
        const kept = rows.filter((row) => row.at >= olderThan);
        rows.length = 0;
        rows.push(...kept);
        return before - rows.length;
      });
    },
  };
}

export function loginPairBucket(email: string, ip: string) {
  return `login:pair:${email}:${ip}`;
}

export function loginIpBucket(ip: string) {
  return `login:ip:${ip}`;
}

export async function loginIsLimited(store: RateStore, email: string, ip: string, now = Date.now()) {
  const [pairCount, ipCount] = await Promise.all([
    store.count(loginPairBucket(email, ip), LOGIN_WINDOW_MS, now),
    store.count(loginIpBucket(ip), LOGIN_WINDOW_MS, now),
  ]);
  return pairCount >= LOGIN_PAIR_LIMIT || ipCount >= LOGIN_IP_LIMIT;
}

export async function assessLogin(
  store: RateStore,
  email: string,
  ip: string,
  passwordOk: boolean,
  now = Date.now(),
): Promise<"ok" | "limited" | "bad"> {
  const pair = loginPairBucket(email, ip);
  const ipBucket = loginIpBucket(ip);
  const [pairCount, ipCount] = await Promise.all([
    store.count(pair, LOGIN_WINDOW_MS, now),
    store.count(ipBucket, LOGIN_WINDOW_MS, now),
  ]);
  if (pairCount >= LOGIN_PAIR_LIMIT || ipCount >= LOGIN_IP_LIMIT) return "limited";
  if (!passwordOk) {
    const recorded = await store.consume(
      [
        { bucket: pair, limit: LOGIN_PAIR_LIMIT, windowMs: LOGIN_WINDOW_MS },
        { bucket: ipBucket, limit: LOGIN_IP_LIMIT, windowMs: LOGIN_WINDOW_MS },
      ],
      now,
    );
    return recorded ? "bad" : "limited";
  }
  await store.clear(pair);
  return "ok";
}

type RateClient = Pick<PrismaClient, "$transaction" | "rateHit">;

export function prismaRateStore(prisma: RateClient): RateStore {
  return {
    async consume(slots) {
      if (slots.length === 0) return true;
      return prisma.$transaction(async (tx) => {
        const buckets = [...new Set(slots.map((slot) => slot.bucket))].sort();
        for (const bucket of buckets) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${bucket})::bigint)`;
        }
        const now = Date.now();
        for (const slot of slots) {
          const count = await tx.rateHit.count({
            where: { bucket: slot.bucket, createdAt: { gte: new Date(now - slot.windowMs) } },
          });
          if (count >= slot.limit) return false;
        }
        await tx.rateHit.createMany({ data: slots.map((slot) => ({ bucket: slot.bucket })) });
        return true;
      });
    },
    async count(bucket, windowMs, now = Date.now()) {
      return prisma.rateHit.count({
        where: { bucket, createdAt: { gte: new Date(now - windowMs) } },
      });
    },
    async clear(bucket) {
      await prisma.rateHit.deleteMany({ where: { bucket } });
    },
    async prune(olderThan) {
      const result = await prisma.rateHit.deleteMany({ where: { createdAt: { lt: new Date(olderThan) } } });
      return result.count;
    },
  };
}

export function activeRateStore(): RateStore | null {
  const prisma = getPrisma();
  if (!prisma) return null;
  return prismaRateStore(prisma);
}

export function maybePruneRateHits(store: RateStore, now = Date.now(), odds = RATE_PRUNE_ODDS) {
  if (Math.random() >= odds) return;
  void store.prune(now - 60 * 60 * 1000).catch(() => undefined);
}

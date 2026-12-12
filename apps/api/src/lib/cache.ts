import { Redis } from "ioredis";
import { env } from "../env.js";

/**
 * Read-through cache for hot, read-heavy data (vendor lists, menus).
 * Redis when REDIS_URL is set (shared by every API instance), otherwise in-process.
 */
interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSec: number): Promise<void>;
  del(...keys: string[]): Promise<void>;
}

class MemoryStore implements Store {
  private map = new Map<string, { v: string; exp: number }>();
  async get(key: string) {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (hit.exp < Date.now()) return this.map.delete(key), null;
    return hit.v;
  }
  async set(key: string, v: string, ttl: number) {
    if (this.map.size > 5000) this.map.delete(this.map.keys().next().value!);
    this.map.set(key, { v, exp: Date.now() + ttl * 1000 });
  }
  async del(...keys: string[]) {
    keys.forEach((k) => this.map.delete(k));
  }
}

class RedisStore implements Store {
  constructor(private r: Redis) {}
  get(key: string) {
    return this.r.get(key);
  }
  async set(key: string, v: string, ttl: number) {
    await this.r.set(key, v, "EX", ttl);
  }
  async del(...keys: string[]) {
    if (keys.length) await this.r.del(...keys);
  }
}

export const redis = env.redisUrl ? new Redis(env.redisUrl, { maxRetriesPerRequest: 2 }) : null;
const store: Store = redis ? new RedisStore(redis) : new MemoryStore();

export async function cached<T>(key: string, ttlSec: number, load: () => Promise<T>): Promise<T> {
  const hit = await store.get(key).catch(() => null);
  if (hit) return JSON.parse(hit) as T;
  const value = await load();
  await store.set(key, JSON.stringify(value), ttlSec).catch(() => {});
  return value;
}

// Any menu or kitchen change can affect the cross-kitchen dish list, so drop it too.
export const invalidate = (...k: string[]) => store.del(...k, "dishes:list").catch(() => {});

export const keys = {
  vendors: "vendors:list",
  dishes: "dishes:list",
  vendor: (slugOrId: string) => `vendor:${slugOrId}`,
  menu: (vendorId: string) => `menu:${vendorId}`,
};

import type { IdempotencyStore } from "./IdempotencyStore.js";

export class MemoryIdempotencyStore implements IdempotencyStore {
  private seen = new Map<string, number>();
  private ttlMs = 24 * 60 * 60 * 1000;

  async tryAcquire(messageSid: string): Promise<boolean> {
    const now = Date.now();
    const exp = this.seen.get(messageSid);
    if (exp && exp > now) return false;
    this.seen.set(messageSid, now + this.ttlMs);
    return true;
  }
}
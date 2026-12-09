export class MemoryIdempotencyStore {
    seen = new Map();
    ttlMs = 24 * 60 * 60 * 1000;
    async tryAcquire(messageSid) {
        const now = Date.now();
        const exp = this.seen.get(messageSid);
        if (exp && exp > now)
            return false;
        this.seen.set(messageSid, now + this.ttlMs);
        return true;
    }
}

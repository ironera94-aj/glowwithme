/**
 * Sliding-window per-user rate limiter.
 */
export class RateLimiter {
  constructor({ windowMs = 60_000, maxRequests = 20 } = {}) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
    this.buckets = new Map();
  }

  check(key) {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const timestamps = (this.buckets.get(key) || []).filter((t) => t > cutoff);

    if (timestamps.length >= this.maxRequests) {
      this.buckets.set(key, timestamps);
      const retryAfterMs = Math.max(1000, timestamps[0] + this.windowMs - now);
      return { allowed: false, remaining: 0, retryAfterMs };
    }

    timestamps.push(now);
    this.buckets.set(key, timestamps);
    return { allowed: true, remaining: this.maxRequests - timestamps.length, retryAfterMs: 0 };
  }
}

// Best-effort, per-instance limiter for the preset-only eval route.
// Two buckets: per client address AND one instance-wide bucket, so spoofing
// x-forwarded-for cannot multiply the burn on a single instance. This is not
// a shared/global limit and not a hard credit cap (see README).
export function clientIp(req) {
  const real = String(req.headers?.['x-real-ip'] || '').trim();
  if (real) return real;
  const forwarded = String(req.headers?.['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  // Last hop is the one appended by the nearest proxy; earlier entries are
  // client-supplied and spoofable.
  return forwarded.at(-1) || req.socket?.remoteAddress || 'unknown';
}

export function makeRateLimiter({ perIp = 10, perInstance = 30, windowMs = 60000, now = Date.now } = {}) {
  const hits = new Map();
  let instanceHits = [];
  return function rateLimited(req) {
    const t = now();
    const ip = clientIp(req);
    const windowHits = (hits.get(ip) || []).filter(x => t - x < windowMs);
    instanceHits = instanceHits.filter(x => t - x < windowMs);
    if (windowHits.length >= perIp || instanceHits.length >= perInstance) {
      hits.set(ip, windowHits);
      return true;
    }
    windowHits.push(t);
    instanceHits.push(t);
    hits.set(ip, windowHits);
    if (hits.size > 1000) {
      for (const [key, value] of hits) if (!value.some(x => t - x < windowMs)) hits.delete(key);
      if (hits.size > 1000) hits.clear();
    }
    return false;
  };
}

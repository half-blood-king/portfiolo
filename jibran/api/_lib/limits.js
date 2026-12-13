// Per-IP rate limits and a daily cap on paid (Claude) calls.
// Uses Upstash Redis over REST when configured (free tier, or Vercel Marketplace "Upstash for Redis",
// which sets KV_REST_API_URL / KV_REST_API_TOKEN). Without Redis it falls back to in-memory counters,
// which only hold per serverless instance, so configure Redis in production.
const rUrl = () => (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").replace(/\/$/, "");
const rToken = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
export const redisConfigured = () => Boolean(rUrl() && rToken());

async function pipeline(cmds) {
  const res = await fetch(`${rUrl()}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${rToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
  });
  if (!res.ok) throw new Error(`Upstash Redis ${res.status}`);
  return res.json();
}

const mem = new Map();
function memIncr(key, ttlSec) {
  const now = Date.now();
  const e = mem.get(key);
  if (!e || e.exp < now) { mem.set(key, { n: 1, exp: now + ttlSec * 1000 }); return 1; }
  e.n += 1;
  return e.n;
}

// Fixed-window counter. Returns the count after incrementing.
export async function incr(key, ttlSec) {
  if (!redisConfigured()) return memIncr(key, ttlSec);
  try {
    const out = await pipeline([["SET", key, "0", "EX", String(ttlSec), "NX"], ["INCR", key]]);
    return Number(out[1]?.result ?? 0);
  } catch (e) {
    console.error("rate limit store error", e.message);
    return memIncr(key, ttlSec); // fail open-ish, but still bounded per instance
  }
}

const num = (v, d) => (Number.isFinite(Number(v)) && v !== "" && v !== undefined ? Number(v) : d);

export async function checkIp(ip) {
  const perMin = num(process.env.CHAT_LIMIT_PER_MINUTE, 6);
  const perDay = num(process.env.CHAT_LIMIT_PER_DAY, 40);
  const day = new Date().toISOString().slice(0, 10);
  const [m, d] = await Promise.all([incr(`rl:m:${ip}`, 60), incr(`rl:d:${day}:${ip}`, 86400)]);
  if (m > perMin) return { ok: false, retryAfter: 60, reason: "Too many questions in a minute. Please wait a moment." };
  if (d > perDay) return { ok: false, retryAfter: 3600, reason: "Daily question limit reached. Please email me instead." };
  return { ok: true };
}

// Counts one paid call for today and reports whether it is still under the cap.
export async function takePaidBudget() {
  const cap = num(process.env.CLAUDE_DAILY_LIMIT, 300);
  if (cap <= 0) return false;
  const day = new Date().toISOString().slice(0, 10);
  return (await incr(`paid:${day}`, 90000)) <= cap;
}

// Keeps the last 1000 questions so you can see what recruiters ask (read with LRANGE chat:log 0 50).
export async function logQuestion(entry) {
  const line = JSON.stringify({ t: new Date().toISOString(), ...entry });
  console.log("chat", line);
  if (!redisConfigured()) return;
  try { await pipeline([["LPUSH", "chat:log", line], ["LTRIM", "chat:log", "0", "999"]]); } catch {}
}

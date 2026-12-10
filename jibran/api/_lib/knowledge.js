// Loads knowledge/*.md and splits it into chunks, one per "##" section.
// Shared by the ingest script and the chat API (as a keyword-search fallback).
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const KNOWLEDGE_DIR = join(here, "..", "..", "knowledge");

const MAX_CHARS = 1800; // ~400 tokens; long sections are split by paragraph

function parseFrontMatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

function splitLong(text) {
  if (text.length <= MAX_CHARS) return [text];
  const out = [];
  let cur = "";
  for (const para of text.split(/\n{2,}/)) {
    if (cur && cur.length + para.length + 2 > MAX_CHARS) { out.push(cur); cur = ""; }
    cur = cur ? `${cur}\n\n${para}` : para;
  }
  if (cur) out.push(cur);
  return out;
}

export function loadChunks(dir = KNOWLEDGE_DIR) {
  const files = readdirSync(dir).filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md").sort();
  const chunks = [];
  for (const file of files) {
    const raw = readFileSync(join(dir, file), "utf8");
    const { meta, body } = parseFrontMatter(raw);
    const clean = body.replace(/<!--[\s\S]*?-->/g, "").replace(/\r/g, "");
    const slug = file.replace(/\.md$/, "");
    const sections = clean.split(/^## /m);
    sections.forEach((sec, si) => {
      const trimmed = sec.trim();
      if (!trimmed) return;
      const nl = trimmed.indexOf("\n");
      const heading = si === 0 ? (meta.title || slug) : (nl === -1 ? trimmed : trimmed.slice(0, nl)).trim();
      const text = (si === 0 ? trimmed : trimmed.slice(nl + 1)).trim();
      if (!text) return;
      splitLong(text).forEach((part, pi) => {
        chunks.push({
          id: `${slug}#${si}${pi ? `-${pi}` : ""}`,
          // The embedded text carries the page and section title so retrieval sees the context.
          text: `${meta.title || slug} — ${heading}\n\n${part}`,
          source: meta.source || meta.title || slug,
          section: heading,
          file,
        });
      });
    });
  }
  return chunks;
}

// --- Keyword fallback (BM25) used when no vector index is configured ---
const STOP = new Set("a an and are as at be by did do does for from had has have he her his how i in is it its me my of on or our she so that the their them they this to was we were what when where which who why will with you your about can tell".split(" "));
const tokenize = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9+#.]+/g, " ").split(" ").map((t) => t.replace(/\.+$/, "")).filter((t) => t && !STOP.has(t));

let bm25Cache;
export function keywordSearch(query, topK = 5) {
  if (!bm25Cache) {
    const docs = loadChunks().map((c) => ({ ...c, toks: tokenize(c.text) }));
    const df = new Map();
    for (const d of docs) for (const t of new Set(d.toks)) df.set(t, (df.get(t) || 0) + 1);
    const avg = docs.reduce((n, d) => n + d.toks.length, 0) / Math.max(docs.length, 1);
    bm25Cache = { docs, df, avg };
  }
  const { docs, df, avg } = bm25Cache;
  const q = tokenize(query);
  const N = docs.length, k1 = 1.4, b = 0.75;
  const scored = docs.map((d) => {
    let s = 0;
    for (const t of q) {
      const f = d.toks.filter((x) => x === t).length;
      if (!f) continue;
      const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
      s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.toks.length) / avg)));
    }
    return { ...d, score: s };
  });
  const hits = scored.filter((d) => d.score > 0).sort((a, b) => b.score - a.score).slice(0, topK);
  // Always give the model the profile summary when keywords miss, so it can still answer general questions.
  if (!hits.length) return docs.filter((d) => d.file === "profile.md").slice(0, 2).map(({ toks, ...d }) => ({ ...d, score: 0 }));
  return hits.map(({ toks, ...d }) => d);
}

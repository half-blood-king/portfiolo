#!/usr/bin/env node
// Chunks knowledge/*.md and upserts it into Upstash Vector (which embeds the text with its
// built-in model), then deletes chunks that no longer exist. Runs as the Vercel build command.
// Skips cleanly when Upstash isn't configured, so deploys never fail because of it.
// Usage: node scripts/ingest.mjs [--dry-run]
import { loadChunks } from "../api/_lib/knowledge.js";
import { vectorConfigured, upsertData, listIds, deleteIds } from "../api/_lib/vector.js";

const chunks = loadChunks();
console.log(`[ingest] ${chunks.length} chunks from knowledge/`);

if (process.argv.includes("--dry-run")) {
  for (const c of chunks) console.log(`- ${c.id} (${c.text.length} chars) ${c.section}`);
  process.exit(0);
}
if (!vectorConfigured()) {
  console.log("[ingest] UPSTASH_VECTOR_REST_URL / UPSTASH_VECTOR_REST_TOKEN not set; skipping. The chat API will use keyword search.");
  process.exit(0);
}

try {
  for (let i = 0; i < chunks.length; i += 50) {
    await upsertData(chunks.slice(i, i + 50).map((c) => ({
      id: c.id,
      data: c.text,
      metadata: { source: c.source, section: c.section, file: c.file },
    })));
  }
  const keep = new Set(chunks.map((c) => c.id));
  const stale = (await listIds()).filter((id) => !keep.has(id));
  if (stale.length) await deleteIds(stale);
  console.log(`[ingest] upserted ${chunks.length}, removed ${stale.length} stale`);
} catch (e) {
  // Don't block the deploy: the previous index stays in place and keyword search still works.
  console.warn(`[ingest] failed, keeping the existing index: ${e.message}`);
}

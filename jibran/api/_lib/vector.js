// Minimal Upstash Vector REST client. The index must be created with a built-in
// embedding model (e.g. BAAI/bge-small-en-v1.5), so Upstash embeds the text for us
// and no separate embeddings API key is needed.
const url = () => (process.env.UPSTASH_VECTOR_REST_URL || "").replace(/\/$/, "");
const token = () => process.env.UPSTASH_VECTOR_REST_TOKEN || "";

export const vectorConfigured = () => Boolean(url() && token());

async function call(path, body, method = "POST") {
  const res = await fetch(`${url()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(`Upstash Vector ${path} failed (${res.status}): ${json.error || res.statusText}`);
  return json.result;
}

export async function queryVector(text, topK = 5) {
  const result = await call("/query-data", { data: text, topK, includeMetadata: true, includeData: true });
  return (result || []).map((r) => ({
    id: r.id,
    score: r.score,
    text: r.data || r.metadata?.text || "",
    source: r.metadata?.source || "",
    section: r.metadata?.section || "",
  }));
}

export const upsertData = (items) => call("/upsert-data", items);
export const deleteIds = (ids) => call("/delete", ids, "DELETE");

export async function listIds() {
  const ids = [];
  let cursor = "0";
  do {
    const r = await call("/range", { cursor, limit: 1000 });
    for (const v of r.vectors || []) ids.push(v.id);
    cursor = r.nextCursor;
  } while (cursor && cursor !== "0" && cursor !== "");
  return ids;
}

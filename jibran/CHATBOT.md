# "Ask about my experience" chatbot

The RAG API behind the "Ask me anything about Jibran" panel on his portfolio. Recruiters ask
questions; it answers from the files in [`knowledge/`](knowledge/), and says it doesn't know when they
don't cover something. If this API isn't deployed or has no model key, the panel falls back to the
separate extractive service at ask-jibran-psi.vercel.app.

```
knowledge/*.md ──(deploy: scripts/ingest.mjs)──▶ Upstash Vector (built-in bge embeddings)
                                                     │
visitor question ─▶ /api/chat ─▶ rate limit ─▶ top-6 chunks ─▶ model router ─▶ streamed answer
                                                                 Groq (free)
                                                                 └▶ Gemini (free)
                                                                    └▶ Claude Haiku 5.5 (paid, daily cap)
```

- **Sources:** `knowledge/*.md`, one chunk per `##` section. `<!-- TODO(Jibran): ... -->`
  comments are stripped before indexing, so placeholders never reach the bot.
- **Embeddings and storage:** Upstash Vector with a built-in embedding model, so there is no
  separate embeddings key and it fits the free tier. Without Upstash, the API falls back to
  BM25 keyword search over the same files, so the bot still works.
- **Model router (`api/_lib/router.js`):** tries Groq, then Gemini, then Claude Haiku. A provider
  is skipped when its key is missing, and the router moves to the next one on a 429, a 5xx,
  or no first token within 12 seconds. Claude calls are capped per day (`CLAUDE_DAILY_LIMIT`).
- **Guardrails:** per-IP limits (6 a minute, 40 a day by default), question length cap,
  grounded-only system prompt, and the last 1,000 questions logged to Redis (`chat:log`).
- **No keys set:** `GET /api/chat` returns `{"enabled": false}` and the panel uses the extractive
  service instead, so the page works exactly as before, including under `npx serve`.

## Vercel setup

The Vercel project for Jibran must keep **Root Directory = `jibran`**. `vercel.json` sets the
build command to `node scripts/ingest.mjs`, which re-indexes on every deploy and exits cleanly
when Upstash isn't configured. Output stays the folder root, as before.

### Environment variables

Set these under Project → Settings → Environment Variables (Production and Preview), then redeploy.

| Variable | Needed? | Where to get it |
| --- | --- | --- |
| `GROQ_API_KEY` | At least one model key | console.groq.com → API Keys (free tier) |
| `GEMINI_API_KEY` | At least one model key | aistudio.google.com → Get API key (free tier) |
| `ANTHROPIC_API_KEY` | Recommended as the paid fallback | platform.claude.com → API keys. Also set a monthly spend limit there. |
| `UPSTASH_VECTOR_REST_URL`, `UPSTASH_VECTOR_REST_TOKEN` | Recommended (real vector search) | Upstash console → Vector → create index with embedding model **BAAI/bge-small-en-v1.5** (or any built-in model), dense, cosine. Copy the REST URL and token. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Recommended (rate limits that hold across instances, question log) | Upstash console → Redis, or Vercel Marketplace "Upstash for Redis" (that sets `KV_REST_API_URL` / `KV_REST_API_TOKEN`, which also work). |

Optional tuning:

| Variable | Default |
| --- | --- |
| `GROQ_MODEL` | `openai/gpt-oss-120b` |
| `GEMINI_MODEL` | `gemini-flash-latest` |
| `CLAUDE_MODEL` | `claude-haiku-5-5` |
| `CLAUDE_DAILY_LIMIT` | `300` Claude calls a day (0 turns Claude off) |
| `CHAT_LIMIT_PER_MINUTE` / `CHAT_LIMIT_PER_DAY` | `6` / `40` per IP |

## Editing the knowledge

1. Edit or add a `.md` file in `knowledge/` (see `knowledge/README.md` for the rules).
2. `npm run ingest:dry` lists the chunks that will be indexed.
3. Push. The deploy re-indexes and removes chunks that no longer exist.

To see what people ask: in the Upstash Redis console, run `LRANGE chat:log 0 50`.

## Local testing

`npx serve .` shows the static site only (the panel uses the extractive service). To run the API too,
use `npx vercel dev` with the env vars in `.env.local`.

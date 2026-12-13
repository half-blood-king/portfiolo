// Model router with fallback: Groq (free tier) -> Gemini (free tier) -> Claude Haiku (paid).
// A provider is skipped if its key isn't set. If a provider errors (429 rate limit, 5xx, timeout)
// before it streams its first token, the router moves on to the next one. Once text is flowing
// to the visitor we stay on that provider.
import Anthropic from "@anthropic-ai/sdk";
import { takePaidBudget } from "./limits.js";

const FIRST_TOKEN_TIMEOUT_MS = 12000;
const MAX_OUTPUT_TOKENS = 700;

class ProviderError extends Error {
  constructor(provider, status, message) { super(`${provider}: ${status} ${message}`); this.status = status; }
}

// Parses a text/event-stream body into parsed JSON "data:" payloads.
async function* sse(body) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try { yield JSON.parse(data); } catch {}
    }
  }
}

async function failIfBad(res, name) {
  if (res.ok) return;
  const text = await res.text().catch(() => "");
  throw new ProviderError(name, res.status, text.slice(0, 300));
}

const groq = {
  name: "groq",
  model: () => process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  enabled: () => Boolean(process.env.GROQ_API_KEY),
  async *stream({ system, messages, signal }) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal,
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model(),
        stream: true,
        temperature: 0.3,
        max_completion_tokens: MAX_OUTPUT_TOKENS,
        ...(this.model().startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        messages: [{ role: "system", content: system }, ...messages],
      }),
    });
    await failIfBad(res, "groq");
    for await (const ev of sse(res.body)) {
      if (ev.error) throw new ProviderError("groq", 500, ev.error.message || "stream error");
      const t = ev.choices?.[0]?.delta?.content;
      if (t) yield t;
    }
  },
};

const gemini = {
  name: "gemini",
  model: () => process.env.GEMINI_MODEL || "gemini-flash-latest",
  enabled: () => Boolean(process.env.GEMINI_API_KEY),
  async *stream({ system, messages, signal }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model())}:streamGenerateContent?alt=sse`;
    const res = await fetch(url, {
      method: "POST",
      signal,
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0.3, maxOutputTokens: MAX_OUTPUT_TOKENS * 2 },
      }),
    });
    await failIfBad(res, "gemini");
    for await (const ev of sse(res.body)) {
      if (ev.error) throw new ProviderError("gemini", ev.error.code || 500, ev.error.message || "stream error");
      for (const p of ev.candidates?.[0]?.content?.parts || []) if (p.text && !p.thought) yield p.text;
    }
  },
};

let anthropicClient;
const claude = {
  name: "claude",
  model: () => process.env.CLAUDE_MODEL || "claude-haiku-5-5",
  enabled: () => Boolean(process.env.ANTHROPIC_API_KEY),
  async *stream({ system, messages, signal }) {
    if (!(await takePaidBudget())) throw new ProviderError("claude", 429, "daily paid budget reached");
    anthropicClient ||= new Anthropic({ maxRetries: 1 });
    const stream = anthropicClient.messages.stream(
      {
        model: this.model(),
        max_tokens: 2048, // includes adaptive thinking; replies themselves are kept short by the prompt
        output_config: { effort: "low" },
        system,
        messages,
      },
      { signal },
    );
    for await (const ev of stream) {
      if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") yield ev.delta.text;
    }
  },
};

export const PROVIDERS = [groq, gemini, claude];
export const anyProviderEnabled = () => PROVIDERS.some((p) => p.enabled());

// Returns { provider, model, stream } where stream is an async iterator of text,
// already primed with its first chunk so a failure before output falls through to the next provider.
export async function routeChat({ system, messages }) {
  const errors = [];
  const failures = []; // { provider, status } only: safe to expose for debugging, no messages or keys
  for (const p of PROVIDERS) {
    if (!p.enabled()) continue;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new Error("first token timeout")), FIRST_TOKEN_TIMEOUT_MS);
    const it = p.stream({ system, messages, signal: ctrl.signal });
    try {
      let first;
      // Skip empty chunks until real text arrives.
      do { first = await it.next(); } while (!first.done && !first.value);
      clearTimeout(timer);
      if (first.done) throw new ProviderError(p.name, 502, "empty response");
      async function* rest() { yield first.value; yield* it; }
      return { provider: p.name, model: p.model(), stream: rest() };
    } catch (e) {
      clearTimeout(timer);
      ctrl.abort();
      errors.push(`${p.name}: ${e.message}`);
      failures.push(`${p.name}:${e.status || (e.name === "AbortError" || /timeout/.test(e.message) ? "timeout" : "error")}`);
      console.warn("router fallback", p.name, e.message);
    }
  }
  const err = new Error(`All providers failed: ${errors.join(" | ") || "none configured"}`);
  err.status = errors.length ? 503 : 501;
  err.failures = failures;
  throw err;
}

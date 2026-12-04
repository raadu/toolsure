import "server-only";
import { GroqError, type GroqResult } from "./errors";
import type { ChatMessage } from "./prompt";

export { GroqError, type GroqResult };

export const DEFAULT_MODEL = "openai/gpt-oss-120b";
const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

/** Parses "1m26.4s", "3s", "250ms" or a plain number of seconds. */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  if (/^\d+(\.\d+)?$/.test(value)) return Math.ceil(Number(value));
  const m = /^(?:(\d+)m)?(?:([\d.]+)s)?(?:(\d+)ms)?$/.exec(value);
  if (!m) return undefined;
  return Math.max(1, Math.ceil(Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) + Number(m[3] ?? 0) / 1000));
}

/** One chat completion with strict JSON-schema output. */
export async function groqJson(options: {
  messages: ChatMessage[];
  schema: Record<string, unknown>;
  maxTokens: number;
  timeoutMs?: number;
  /** Aborts the call when the visitor leaves (the route passes the request's signal). */
  signal?: AbortSignal;
}): Promise<GroqResult> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new GroqError("not-configured");
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: options.messages,
        temperature: 0.2,
        max_completion_tokens: options.maxTokens,
        response_format: { type: "json_schema", json_schema: { name: "report", strict: true, schema: options.schema } },
        // gpt-oss models reason before answering; low effort keeps within the free token budget.
        ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low", include_reasoning: false } : {}),
      }),
      signal: AbortSignal.any([
        AbortSignal.timeout(options.timeoutMs ?? 50_000),
        ...(options.signal ? [options.signal] : []),
      ]),
      cache: "no-store",
    });
  } catch (error) {
    throw new GroqError(error instanceof DOMException && error.name === "TimeoutError" ? "timeout" : "upstream");
  }

  if (res.status === 429) {
    throw new GroqError(
      "rate-limit",
      parseRetryAfter(res.headers.get("retry-after")) ?? parseRetryAfter(res.headers.get("x-ratelimit-reset-tokens")) ?? 60,
    );
  }
  if (res.status === 401 || res.status === 403) throw new GroqError("not-configured");
  if (res.status === 400) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
    throw new GroqError(body?.error?.code === "json_validate_failed" ? "bad-output" : "upstream");
  }
  if (!res.ok) throw new GroqError("upstream");

  const data = (await res.json()) as {
    model?: string;
    choices?: { message?: { content?: string } }[];
    usage?: GroqResult["usage"];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new GroqError("upstream");
  return { content, model: data.model ?? model, usage: data.usage };
}

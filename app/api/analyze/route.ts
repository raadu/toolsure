import { groqJson, GroqError } from "@/lib/analyze/groq";
import { lookupCves } from "@/lib/analyze/nvd-fetch";
import { analyze } from "@/lib/analyze/run";
import { AnalyzeRequest } from "@/lib/analyze/schema";

/** The model call takes 5–30 s; leave room for one retry. */
export const maxDuration = 60;

const MAX_BODY_BYTES = 200_000;

type ErrorCode = "bad-request" | "too-large" | "not-configured" | "busy" | "timeout" | "ai-error";

const fail = (status: number, error: ErrorCode, extra: Record<string, unknown> = {}, headers?: HeadersInit) =>
  Response.json({ error, ...extra }, { status, headers });

/**
 * POST /api/analyze
 * Body: { locale: "sv" | "en", policyText: string (already redacted), tools: [{ id, usage? }] }
 * Stateless: nothing is stored or logged, including the policy.
 */
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return fail(413, "too-large");

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, "too-large");
    body = JSON.parse(text);
  } catch {
    return fail(400, "bad-request");
  }

  const parsed = AnalyzeRequest.safeParse(body);
  if (!parsed.success) {
    return fail(400, "bad-request", { issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) });
  }

  try {
    const result = await analyze(parsed.data, {
      // Stop the AI call if the visitor leaves, so the free quota is not spent for nothing.
      groq: (options) => groqJson({ ...options, signal: request.signal }),
      lookupCves,
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof GroqError) {
      switch (error.kind) {
        case "not-configured":
          return fail(500, "not-configured");
        case "rate-limit":
          return fail(429, "busy", { retryAfter: error.retryAfter }, { "Retry-After": String(error.retryAfter ?? 60) });
        case "timeout":
          return fail(504, "timeout");
        default:
          return fail(502, "ai-error");
      }
    }
    // Only the error type is logged, never the request.
    console.error("analyze failed:", error instanceof Error ? error.name : typeof error);
    return fail(500, "ai-error");
  }
}

import { z } from "zod";
import { groqJson, GroqError } from "@/lib/analyze/groq";
import { Report } from "@/lib/analyze/schema";
import { localizedRegulations, translateReport } from "@/lib/analyze/translate";

export const maxDuration = 60;

const MAX_BODY_BYTES = 100_000;

const TranslateRequest = z.strictObject({
  from: z.enum(["sv", "en"]),
  to: z.enum(["sv", "en"]),
  report: Report,
  regulationIds: z.array(z.string().max(60)).max(40),
});

type ErrorCode = "bad-request" | "too-large" | "not-configured" | "busy" | "timeout" | "ai-error";

const fail = (status: number, error: ErrorCode, extra: Record<string, unknown> = {}, headers?: HeadersInit) =>
  Response.json({ error, ...extra }, { status, headers });

/**
 * POST /api/translate
 * Body: { from, to, report, regulationIds } — the finished report only, never the policy.
 * Returns { report, regulations } in the target language. Stateless, nothing is stored.
 */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail(413, "too-large");

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, "too-large");
    body = JSON.parse(text);
  } catch {
    return fail(400, "bad-request");
  }
  const parsed = TranslateRequest.safeParse(body);
  if (!parsed.success) return fail(400, "bad-request");
  const { from, to, report, regulationIds } = parsed.data;

  try {
    const translated = await translateReport(report, from, to, {
      groq: (options) => groqJson({ ...options, signal: request.signal }),
    });
    return Response.json(
      { report: translated, regulations: localizedRegulations(regulationIds, to) },
      { headers: { "Cache-Control": "no-store" } },
    );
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
    console.error("translate failed:", error instanceof Error ? error.name : typeof error);
    return fail(500, "ai-error");
  }
}

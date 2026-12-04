/** Shared by the server-only Groq client and the testable pipeline. */

/** "bad-output": the answer did not match the schema (worth one retry). */
export type GroqErrorKind = "not-configured" | "rate-limit" | "timeout" | "upstream" | "bad-output";

export class GroqError extends Error {
  constructor(
    public kind: GroqErrorKind,
    /** Seconds to wait before retrying (rate limit only). */
    public retryAfter?: number,
  ) {
    super(kind);
  }
}

export type GroqResult = { content: string; model: string; usage?: { prompt_tokens?: number; completion_tokens?: number } };

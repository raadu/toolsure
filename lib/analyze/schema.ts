import { z } from "zod";
import { AI_TOOLS } from "@/data/tools";

/** Longest policy text the route accepts (it is trimmed further for the prompt). */
export const MAX_POLICY_CHARS = 60_000;
/**
 * Tools per request. Groq's free tier allows 8,000 tokens a minute, which fits
 * the policy plus about three tool cards. The page sends larger selections in
 * batches of three, one after another (docs/PLAN.md §5d).
 */
export const MAX_TOOLS_PER_REQUEST = 3;

const toolIds = AI_TOOLS.map((t) => t.id) as [string, ...string[]];

export const AnalyzeRequest = z.strictObject({
  locale: z.enum(["sv", "en"]),
  /** The redacted policy, exactly as shown in "What will be sent". */
  policyText: z.string().trim().min(1).max(MAX_POLICY_CHARS),
  tools: z
    .array(
      z.strictObject({
        id: z.enum(toolIds),
        usage: z.string().trim().max(300).optional(),
      }),
    )
    .min(1)
    .max(MAX_TOOLS_PER_REQUEST)
    .refine((tools) => new Set(tools.map((t) => t.id)).size === tools.length, "Duplicate tools"),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequest>;

export const RISK_LEVELS = ["high", "medium", "low"] as const;
export const RISK_CATEGORIES = [
  "data-protection",
  "data-transfer",
  "security",
  "ai-act",
  "company-policy",
  "reliability",
] as const;

/*
 * The report the model must return. Sent to Groq as a strict JSON schema, so
 * every field is required (nullable where optional) and no limits are set
 * here: lengths are capped after validation (see verify.ts).
 */
const Risk = z.strictObject({
  category: z.enum(RISK_CATEGORIES),
  title: z.string(),
  explanation: z.string(),
  /** A short quote from the company policy, copied word for word, or null. */
  policyQuote: z.string().nullable(),
  regulationIds: z.array(z.string()),
  incidentIds: z.array(z.string()),
  cveIds: z.array(z.string()),
});

const ToolAssessment = z.strictObject({
  toolId: z.string(),
  riskLevel: z.enum(RISK_LEVELS),
  verdict: z.string(),
  risks: z.array(Risk),
  actions: z.array(z.string()),
  alternatives: z.array(z.strictObject({ name: z.string(), why: z.string() })),
});

export const Report = z.strictObject({
  summary: z.strictObject({
    overallRisk: z.enum(RISK_LEVELS),
    headline: z.string(),
    topActions: z.array(z.string()),
  }),
  tools: z.array(ToolAssessment),
});
export type Report = z.infer<typeof Report>;
export type ToolAssessment = z.infer<typeof ToolAssessment>;
export type Risk = z.infer<typeof Risk>;

/** JSON schema for Groq's strict structured output. */
export const REPORT_JSON_SCHEMA = (() => {
  const schema = z.toJSONSchema(Report) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
})();

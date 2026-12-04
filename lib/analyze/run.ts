/**
 * The analysis behind POST /api/analyze: gathers the knowledge for the chosen
 * tools, asks the model once for the whole report, validates it and removes
 * anything it was not given. Dependencies are injectable for tests.
 */
import { AI_TOOLS } from "@/data/tools";
import { buildIncidentContext, citationId } from "@/lib/knowledge/incident-context";
import { incidentIndex, type RankedIncident } from "@/lib/knowledge/incidents";
import { buildRegulationContext, type Lang } from "@/lib/knowledge/regulations";
import { GroqError, type GroqResult } from "./errors";
import type { Cve } from "./nvd";
import type { CveLookup } from "./nvd-fetch";
import { policyExcerpt } from "./policy";
import { type ChatMessage, cveBlock, estimateTokens, SCHEMA_TOKENS, systemPrompt, toolsBlock, userPrompt } from "./prompt";
import { type AnalyzeRequest, Report, REPORT_JSON_SCHEMA } from "./schema";
import { type Rejected, rejectedCount, verifyReport } from "./verify";

/** Groq's free tier allows 8,000 tokens per minute for gpt-oss-120b; stay under it. */
export const TOKEN_BUDGET = 7800;
const POLICY_MAX_CHARS = 9000;
const POLICY_MIN_CHARS = 3000;
/** Room for the answer: a fixed part plus each tool's card (and the model's short reasoning). */
export const outputTokens = (toolCount: number) => Math.min(3400, 700 + 550 * toolCount);

export type AnalyzeDeps = {
  groq: (options: { messages: ChatMessage[]; schema: Record<string, unknown>; maxTokens: number }) => Promise<GroqResult>;
  lookupCves: (toolId: string) => Promise<CveLookup>;
  today?: string;
};

export type SourceRegulation = {
  id: string;
  law: string;
  reference: string;
  appliesFrom: string;
  title: string;
  summary: string;
  url: string;
};
/** The incidents the model was given for one tool, for the incident evidence list. */
export type ToolIncidents = { providerName: string | null; ranked: RankedIncident[] };

export type AnalyzeResult = {
  report: Report;
  sources: {
    regulations: SourceRegulation[];
    incidents: Record<string, ToolIncidents>;
    cves: Record<string, Cve[]>;
  };
  meta: {
    model: string;
    generatedAt: string;
    policyChars: number;
    policyTrimmed: boolean;
    cveLookupFailed: string[];
    /** Requested tools the model left out (the page can ask again for them). */
    missingTools: string[];
    removedCitations: number;
    rejected: Rejected;
    usage?: GroqResult["usage"];
  };
};

export async function analyze(request: AnalyzeRequest, deps: AnalyzeDeps): Promise<AnalyzeResult> {
  const lang: Lang = request.locale;
  const tools = request.tools;
  const ids = tools.map((t) => t.id);

  // 1. Knowledge: EU rules, incidents and vulnerabilities for these tools.
  const firstPolicyPass = policyExcerpt(request.policyText, POLICY_MAX_CHARS);
  const regs = buildRegulationContext({
    tools: tools.map((t) => ({ tool: t.id, usage: t.usage })),
    policyText: firstPolicyPass.text,
    lang: "en",
    today: deps.today,
    // The most useful rules come first; the fines and NIS2 are cut first.
    maxChars: 3800,
  });
  const incidents = buildIncidentContext({
    tools: tools.map((t) => ({ tool: t.id, usage: t.usage })),
    policyText: firstPolicyPass.text,
    perTool: 2,
    maxChars: 2000,
  });
  const lookups = await Promise.all(ids.map((id) => deps.lookupCves(id)));
  const cves = Object.fromEntries(ids.map((id, i) => [id, lookups[i].cves]));
  const cveOk = Object.fromEntries(ids.map((id, i) => [id, lookups[i].ok]));

  // 2. Fit the policy into what is left of the token budget.
  const system = systemPrompt(lang);
  const fixed = [system, toolsBlock(tools), regs.block, incidents.block, cveBlock(tools, cves, cveOk)];
  const maxTokens = outputTokens(tools.length);
  const policyTokens = TOKEN_BUDGET - maxTokens - SCHEMA_TOKENS - estimateTokens(fixed.join("\n\n")) - 140; // 140: the task line with the language rule
  const policy = policyExcerpt(
    request.policyText,
    Math.max(POLICY_MIN_CHARS, Math.min(POLICY_MAX_CHARS, Math.floor(policyTokens * 3.3))),
  );

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    {
      role: "user",
      content: userPrompt({
        tools: fixed[1],
        regulations: regs.block,
        incidents: incidents.block,
        vulnerabilities: fixed[4],
        policy: policy.text,
        policyTrimmed: policy.trimmed,
        locale: lang,
      }),
    },
  ];

  // 3. Ask once; if the answer does not fit the schema, ask once more.
  let result: GroqResult;
  let report: Report | null = null;
  try {
    result = await deps.groq({ messages, schema: REPORT_JSON_SCHEMA, maxTokens });
    report = parseReport(result.content);
  } catch (error) {
    if (!(error instanceof GroqError && error.kind === "bad-output")) throw error;
    result = { content: "", model: "" };
  }
  if (!report) {
    result = await deps.groq({
      messages: [
        ...messages,
        { role: "user", content: "Your previous answer did not match the required JSON schema. Return only the corrected JSON report." },
      ],
      schema: REPORT_JSON_SCHEMA,
      maxTokens,
    });
    report = parseReport(result.content);
    if (!report) throw new GroqError("bad-output");
  }

  // 4. Remove anything the model was not given.
  const allowedIncidents = Object.fromEntries(
    ids.map((id) => [id, new Set((incidents.byTool[id] ?? []).map((r) => citationId(r.incident.id)))]),
  );
  const verified = verifyReport(report, {
    toolIds: ids,
    regulationIds: regs.allowedIds,
    incidentIdsByTool: allowedIncidents,
    cveIdsByTool: Object.fromEntries(ids.map((id) => [id, new Set(cves[id].map((c) => c.id))])),
    policyText: request.policyText,
  });

  return {
    report: verified.report,
    sources: {
      regulations: regs.selected.map((r) => ({
        id: r.id,
        law: r.law,
        reference: r.reference,
        appliesFrom: r.appliesFrom,
        title: r.title[lang],
        summary: r.summary[lang],
        url: r.url,
      })),
      incidents: Object.fromEntries(
        ids.map((id) => [
          id,
          {
            providerName: incidentIndex.getEvidenceProfile(id, { subjectType: "tool" }).subject.providerName ?? null,
            ranked: incidents.byTool[id] ?? [],
          },
        ]),
      ),
      cves,
    },
    meta: {
      model: result.model,
      generatedAt: new Date().toISOString(),
      policyChars: policy.text.length,
      policyTrimmed: policy.trimmed,
      cveLookupFailed: ids.filter((id) => !cveOk[id] && AI_TOOLS.some((t) => t.id === id)),
      missingTools: ids.filter((id) => !verified.report.tools.some((t) => t.toolId === id)),
      removedCitations: rejectedCount(verified.rejected),
      rejected: verified.rejected,
      usage: result.usage,
    },
  };
}

function parseReport(content: string): Report | null {
  try {
    const parsed = Report.safeParse(JSON.parse(content));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

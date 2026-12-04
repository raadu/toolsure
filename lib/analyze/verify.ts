/**
 * Checks the model's report against what it was given, so the UI never shows
 * a made-up source: unknown tools, rule IDs, incident IDs, CVE IDs and policy
 * quotes that are not word for word in the policy are removed.
 */
import { verifyIncidentCitations } from "@/lib/knowledge/incident-context";
import { verifyRegulationCitations } from "@/lib/knowledge/regulations";
import { RISK_LEVELS, type Report, type ToolAssessment } from "./schema";

export type Allowed = {
  /** Tool ids in the order they were requested. */
  toolIds: string[];
  regulationIds: ReadonlySet<string>;
  /** Citation IDs per tool ("AIID-123"): an incident may only back the tool it was listed for. */
  incidentIdsByTool: Record<string, ReadonlySet<string>>;
  cveIdsByTool: Record<string, ReadonlySet<string>>;
  /** The full redacted policy, for checking quotes. */
  policyText: string;
};

export type Rejected = {
  tools: string[];
  regulationIds: string[];
  incidentIds: string[];
  cveIds: string[];
  policyQuotes: number;
};

/** Lower-cased, unified quotes and dashes, single spaces: enough to match a quote copied from a PDF. */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[“”„"«»]/g, '"')
    .replace(/[‘’`´]/g, "'")
    .replace(/[‐-―−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

const stripQuoteMarks = (quote: string) => quote.trim().replace(/^["'“”„«»]+|["'“”„«»]+$/g, "").replace(/(?:\.\.\.|…)$/u, "").trim();

const LIMITS = { risks: 4, actions: 3, alternatives: 2, topActions: 3 };

export function verifyReport(report: Report, allowed: Allowed): { report: Report; rejected: Rejected } {
  const rejected: Rejected = { tools: [], regulationIds: [], incidentIds: [], cveIds: [], policyQuotes: 0 };
  const policy = normalize(allowed.policyText);

  const byId = new Map<string, ToolAssessment>();
  for (const tool of report.tools) {
    if (!allowed.toolIds.includes(tool.toolId) || byId.has(tool.toolId)) {
      rejected.tools.push(tool.toolId);
      continue;
    }
    byId.set(tool.toolId, tool);
  }

  const tools = allowed.toolIds.flatMap((toolId) => {
    const tool = byId.get(toolId);
    if (!tool) return [];
    const incidents = allowed.incidentIdsByTool[toolId] ?? new Set<string>();
    const cves = allowed.cveIdsByTool[toolId] ?? new Set<string>();
    return [
      {
        ...tool,
        risks: tool.risks.slice(0, LIMITS.risks).map((risk) => {
          const regs = verifyRegulationCitations(risk.regulationIds, allowed.regulationIds);
          const inc = verifyIncidentCitations(risk.incidentIds, incidents);
          const cveValid: string[] = [];
          for (const raw of risk.cveIds) {
            const id = raw.trim().toUpperCase();
            if (cves.has(id) && !cveValid.includes(id)) cveValid.push(id);
            else rejected.cveIds.push(raw);
          }
          rejected.regulationIds.push(...regs.rejected);
          rejected.incidentIds.push(...inc.rejected);

          let policyQuote = risk.policyQuote ? stripQuoteMarks(risk.policyQuote) : null;
          if (policyQuote && (policyQuote.length < 8 || !policy.includes(normalize(policyQuote)))) {
            rejected.policyQuotes++;
            policyQuote = null;
          }
          return { ...risk, policyQuote, regulationIds: regs.valid, incidentIds: inc.valid, cveIds: cveValid };
        }),
        actions: tool.actions.slice(0, LIMITS.actions),
        alternatives: tool.alternatives.slice(0, LIMITS.alternatives),
      },
    ];
  });

  // The overall level is the worst tool level, so the summary never contradicts the cards.
  const worst = tools.length
    ? RISK_LEVELS.find((level) => tools.some((t) => t.riskLevel === level))!
    : report.summary.overallRisk;

  return {
    report: {
      summary: { ...report.summary, overallRisk: worst, topActions: report.summary.topActions.slice(0, LIMITS.topActions) },
      tools,
    },
    rejected,
  };
}

export const rejectedCount = (r: Rejected) =>
  r.tools.length + r.regulationIds.length + r.incidentIds.length + r.cveIds.length + r.policyQuotes;

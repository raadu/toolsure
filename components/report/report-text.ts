import { toolById } from "@/data/tools";
import type { Dictionary } from "@/i18n/dictionaries";
import type { AnalyzeResult } from "@/lib/analyze/run";
import { ruleLabel } from "./report-view";

/** The report as Markdown-style plain text, for pasting into an email or a document. */
export function reportToText(result: AnalyzeResult, dict: Dictionary): string {
  const t = dict.freeTrial.report;
  const { report, sources } = result;
  const lines: string[] = [
    `# ${t.title}`,
    "",
    `${t.overall}: ${t.levels[report.summary.overallRisk]}`,
    report.summary.headline,
    "",
    `## ${t.topActions}`,
    ...report.summary.topActions.map((a, i) => `${i + 1}. ${a}`),
  ];

  for (const tool of report.tools) {
    const name = toolById(tool.toolId)?.name ?? tool.toolId;
    lines.push("", `## ${name}: ${t.levels[tool.riskLevel]}`, tool.verdict, "", `### ${t.risks}`);
    for (const risk of tool.risks) {
      lines.push(`- **${t.categories[risk.category]}: ${risk.title}.** ${risk.explanation}`);
      if (risk.policyQuote) lines.push(`  > ${t.policyQuote}: "${risk.policyQuote}"`);
      const refs = [
        ...risk.regulationIds.flatMap((id) => {
          const rule = sources.regulations.find((r) => r.id === id);
          return rule ? [`${ruleLabel(rule, t.laws)} (${rule.url})`] : [];
        }),
        ...risk.incidentIds.flatMap((id) => {
          const n = Number(id.replace(/\D/g, ""));
          const hit = sources.incidents[tool.toolId]?.ranked.find((r) => r.incident.id === n);
          return hit ? [`${hit.incident.title} (${hit.incident.url})`] : [];
        }),
        ...risk.cveIds.map((id) => `${id} (https://nvd.nist.gov/vuln/detail/${id})`),
      ];
      if (refs.length) lines.push(`  ${t.sourcesLabel}: ${refs.join("; ")}`);
    }
    lines.push("", `### ${t.actions}`, ...tool.actions.map((a) => `- ${a}`));
    if (tool.alternatives.length) {
      lines.push("", `### ${t.alternatives}`, ...tool.alternatives.map((a) => `- ${a.name}: ${a.why}`));
    }
  }

  const a = dict.incidents.attribution;
  const attribution = a.text.replace("{source}", a.source).replace("{license}", a.license);
  lines.push("", "---", t.disclaimer, `${attribution} (https://incidentdatabase.ai/)`, t.nvdNotice);
  return lines.join("\n");
}

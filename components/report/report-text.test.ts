import { describe, expect, it } from "vitest";
import { reportKey } from "@/components/free-trial/report-step";
import type { Dictionary } from "@/i18n/dictionaries";
import type { AnalyzeResult } from "@/lib/analyze/run";
import en from "@/messages/en.json";
import { reportToText } from "./report-text";

const result = {
  report: {
    summary: { overallRisk: "high", headline: "All tools are risky.", topActions: ["Sign a DPA."] },
    tools: [
      {
        toolId: "deepseek",
        riskLevel: "high",
        verdict: "Do not use.",
        risks: [
          {
            category: "data-transfer",
            title: "Transfer to China",
            explanation: "No adequacy decision.",
            policyQuote: "Data stays in the EU.",
            regulationIds: ["CN-NIL-7"],
            incidentIds: [],
            cveIds: ["CVE-2025-26210"],
          },
        ],
        actions: ["Block it."],
        alternatives: [{ name: "Microsoft 365 Copilot", why: "Approved." }],
      },
    ],
  },
  sources: {
    regulations: [
      {
        id: "CN-NIL-7",
        law: "non-eu",
        reference: "PRC National Intelligence Law, Art. 7",
        appliesFrom: "2017-06-28",
        title: "Chinese law",
        summary: "…",
        url: "https://example.org/nil",
      },
    ],
    incidents: {},
    cves: {},
  },
  meta: {},
} as unknown as AnalyzeResult;

describe("report as text", () => {
  it("includes levels, quotes, sources and the notices", () => {
    const text = reportToText(result, en as unknown as Dictionary);
    expect(text).toContain("Overall risk level: High risk");
    expect(text).toContain("## DeepSeek: High risk");
    expect(text).toContain('> From your policy: "Data stays in the EU."');
    expect(text).toContain("PRC National Intelligence Law, Art. 7 (https://example.org/nil)");
    expect(text).toContain("https://nvd.nist.gov/vuln/detail/CVE-2025-26210");
    expect(text).toContain("AI Incident Database");
    expect(text).toContain("not endorsed or certified by the NVD");
  });
});

describe("report key", () => {
  it("changes when the policy or the tools change", () => {
    const a = reportKey("policy text", ["chatgpt"]);
    expect(reportKey("policy text", ["chatgpt"])).toBe(a);
    expect(reportKey("policy text!", ["chatgpt"])).not.toBe(a);
    expect(reportKey("policy text", ["chatgpt", "deepseek"])).not.toBe(a);
  });
});

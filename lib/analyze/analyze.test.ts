import { describe, expect, it } from "vitest";
import { GroqError } from "./errors";
import { parseNvd, NVD_QUERIES } from "./nvd";
import { policyExcerpt } from "./policy";
import { analyze, type AnalyzeDeps } from "./run";
import { AnalyzeRequest, type Report } from "./schema";
import { verifyReport } from "./verify";

const POLICY = [
  "1. Syfte",
  "Denna policy gäller alla medarbetare.",
  "5. AI-verktyg",
  "Endast verktyg som är godkända av IT- och säkerhetsansvarig får användas i arbetet.",
  "Personuppgifter och konfidentiell information ska lagras och behandlas inom EU/EES.",
].join("\n");

const report = (overrides: Partial<Report["tools"][number]> = {}): Report => ({
  summary: { overallRisk: "low", headline: "h", topActions: ["a", "b", "c", "d"] },
  tools: [
    {
      toolId: "deepseek",
      riskLevel: "high",
      verdict: "v",
      risks: [
        {
          category: "data-transfer",
          title: "t",
          explanation: "e",
          policyQuote: "“Personuppgifter och konfidentiell information ska lagras och behandlas inom EU/EES.”",
          regulationIds: ["cn-nil-7", "GDPR-999"],
          incidentIds: ["AIID-1188", "AIID-1"],
          cveIds: ["CVE-2025-26210", "CVE-2099-1"],
        },
      ],
      actions: ["1", "2", "3", "4"],
      alternatives: [],
      ...overrides,
    },
  ],
});

describe("request validation", () => {
  it("accepts up to three known tools and rejects the rest", () => {
    const ok = { locale: "sv", policyText: "x", tools: [{ id: "chatgpt" }, { id: "gemini" }, { id: "deepseek" }] };
    expect(AnalyzeRequest.safeParse(ok).success).toBe(true);
    expect(AnalyzeRequest.safeParse({ ...ok, tools: [{ id: "unknown" }] }).success).toBe(false);
    expect(AnalyzeRequest.safeParse({ ...ok, tools: [{ id: "chatgpt" }, { id: "chatgpt" }] }).success).toBe(false);
    expect(AnalyzeRequest.safeParse({ ...ok, policyText: "  " }).success).toBe(false);
  });
});

describe("policy excerpt", () => {
  it("sends short policies whole", () => {
    expect(policyExcerpt(POLICY, 5000)).toMatchObject({ text: POLICY, trimmed: false });
  });

  it("keeps headings and AI/data lines first when trimming", () => {
    const long = `${POLICY}\n${"Fikarummet städas på fredagar av den som har vecka.\n".repeat(40)}`;
    const { text, trimmed } = policyExcerpt(long, 400);
    expect(trimmed).toBe(true);
    expect(text.length).toBeLessThanOrEqual(400);
    expect(text).toContain("5. AI-verktyg");
    expect(text).toContain("inom EU/EES");
    expect(text).toContain("[…]");
  });
});

describe("NVD parsing", () => {
  const item = (id: string, published: string, text: string, severity = "HIGH") => ({
    cve: {
      id,
      published,
      descriptions: [{ lang: "en", value: text }],
      metrics: { cvssMetricV31: [{ cvssData: { baseSeverity: severity, baseScore: 7.5 } }] },
    },
  });

  it("keeps only the vendor's product, newest first, without LOW", () => {
    const json = {
      vulnerabilities: [
        item("CVE-1", "2025-01-01T00:00", "DeepSeek R1 allows XSS"),
        item("CVE-2", "2026-01-01T00:00", "A WordPress plugin that calls some model"),
        item("CVE-3", "2026-02-01T00:00", "DeepSeek chat leaks data"),
        item("CVE-4", "2026-03-01T00:00", "DeepSeek minor issue", "LOW"),
      ],
    };
    expect(parseNvd(json, NVD_QUERIES.deepseek!).map((c) => c.id)).toEqual(["CVE-3", "CVE-1"]);
  });
});

describe("verifying the report", () => {
  const allowed = {
    toolIds: ["deepseek"],
    regulationIds: new Set(["CN-NIL-7"]),
    incidentIdsByTool: { deepseek: new Set(["AIID-1188"]) },
    cveIdsByTool: { deepseek: new Set(["CVE-2025-26210"]) },
    policyText: POLICY,
  };

  it("keeps supplied sources and removes made-up ones", () => {
    const { report: r, rejected } = verifyReport(report(), allowed);
    const risk = r.tools[0].risks[0];
    expect(risk.regulationIds).toEqual(["CN-NIL-7"]);
    expect(risk.incidentIds).toEqual(["AIID-1188"]);
    expect(risk.cveIds).toEqual(["CVE-2025-26210"]);
    expect(risk.policyQuote).toBe("Personuppgifter och konfidentiell information ska lagras och behandlas inom EU/EES.");
    expect(rejected).toMatchObject({ regulationIds: ["GDPR-999"], incidentIds: ["AIID-1"], cveIds: ["CVE-2099-1"] });
  });

  it("drops quotes that are not in the policy, unknown tools, and caps lists", () => {
    const fake = report();
    fake.tools[0].risks[0].policyQuote = "All AI tools are allowed.";
    fake.tools.push({ ...fake.tools[0], toolId: "made-up" });
    const { report: r, rejected } = verifyReport(fake, allowed);
    expect(r.tools.map((t) => t.toolId)).toEqual(["deepseek"]);
    expect(r.tools[0].risks[0].policyQuote).toBeNull();
    expect(r.tools[0].actions).toHaveLength(3);
    expect(r.summary.topActions).toHaveLength(3);
    expect(r.summary.overallRisk).toBe("high"); // the worst tool level
    expect(rejected.tools).toEqual(["made-up"]);
    expect(rejected.policyQuotes).toBe(1);
  });
});

describe("analyze pipeline", () => {
  const request: AnalyzeRequest = { locale: "en", policyText: POLICY, tools: [{ id: "deepseek" }] };
  const noCves: AnalyzeDeps["lookupCves"] = async () => ({ cves: [], ok: true });

  it("grounds the prompt and returns sources", async () => {
    let prompt = "";
    const result = await analyze(request, {
      lookupCves: noCves,
      today: "2026-12-04",
      groq: async ({ messages }) => {
        prompt = messages.map((m) => m.content).join("\n");
        return { content: JSON.stringify(report()), model: "test" };
      },
    });
    expect(prompt).toContain("<regulations");
    expect(prompt).toContain("[CN-NIL-7]");
    expect(prompt).toContain("<incidents");
    expect(prompt).toContain("<policy>");
    expect(prompt).toContain("Write every text field in English");
    expect(result.sources.regulations.map((r) => r.id)).toContain("CN-NIL-7");
    expect(result.meta.missingTools).toEqual([]);
  });

  it("asks once more when the answer does not match the schema", async () => {
    let calls = 0;
    const result = await analyze(request, {
      lookupCves: noCves,
      groq: async () => {
        calls++;
        return { content: calls === 1 ? '{"not":"a report"}' : JSON.stringify(report()), model: "test" };
      },
    });
    expect(calls).toBe(2);
    expect(result.report.tools).toHaveLength(1);
  });

  it("passes rate limits on and reports missing tools", async () => {
    await expect(
      analyze(request, { lookupCves: noCves, groq: async () => Promise.reject(new GroqError("rate-limit", 30)) }),
    ).rejects.toMatchObject({ kind: "rate-limit", retryAfter: 30 });

    const result = await analyze(
      { ...request, tools: [{ id: "deepseek" }, { id: "chatgpt" }] },
      { lookupCves: noCves, groq: async () => ({ content: JSON.stringify(report()), model: "test" }) },
    );
    expect(result.meta.missingTools).toEqual(["chatgpt"]);
  });
});

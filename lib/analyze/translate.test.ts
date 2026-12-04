import { describe, expect, it, vi } from "vitest";
import { GroqError } from "./errors";
import { systemPrompt, userPrompt } from "./prompt";
import type { Report } from "./schema";
import { applyTexts, collectTexts, localizedRegulations, translateReport } from "./translate";

const report: Report = {
  summary: { overallRisk: "high", headline: "All tools are risky.", topActions: ["Sign a DPA.", "Train staff."] },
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
          incidentIds: ["AIID-1"],
          cveIds: ["CVE-2025-26210"],
        },
      ],
      actions: ["Block it."],
      alternatives: [{ name: "Microsoft 365 Copilot", why: "Approved." }],
    },
  ],
};

const swedish = (texts: string[]) => texts.map((t) => `SV:${t}`);
const fakeGroq = (answer: (texts: string[]) => unknown) =>
  vi.fn(async ({ messages }: { messages: { content: string }[] }) => ({
    content: JSON.stringify(answer(JSON.parse(messages[1].content))),
    model: "test",
  }));

describe("report translation", () => {
  it("collects every sentence and puts translations back in place", () => {
    const texts = collectTexts(report);
    expect(texts).toEqual([
      "All tools are risky.",
      "Sign a DPA.",
      "Train staff.",
      "Do not use.",
      "Transfer to China",
      "No adequacy decision.",
      "Block it.",
      "Microsoft 365 Copilot",
      "Approved.",
    ]);
    const out = applyTexts(report, swedish(texts));
    expect(out.summary.headline).toBe("SV:All tools are risky.");
    expect(out.tools[0].alternatives[0]).toEqual({ name: "SV:Microsoft 365 Copilot", why: "SV:Approved." });
  });

  it("never changes ids, levels, categories, citations or policy quotes", async () => {
    const groq = fakeGroq((texts) => ({ texts: swedish(texts) }));
    const out = await translateReport(report, "en", "sv", { groq });
    const risk = out.tools[0].risks[0];
    expect(out.summary.overallRisk).toBe("high");
    expect(out.tools[0].toolId).toBe("deepseek");
    expect(risk.category).toBe("data-transfer");
    expect(risk.policyQuote).toBe("Data stays in the EU.");
    expect([risk.regulationIds, risk.incidentIds, risk.cveIds]).toEqual([["CN-NIL-7"], ["AIID-1"], ["CVE-2025-26210"]]);
    expect(risk.title).toBe("SV:Transfer to China");
    // The policy quote is not even sent to the model.
    expect(groq.mock.calls[0][0].messages[1].content).not.toContain("Data stays in the EU.");
  });

  it("retries once when the answer has the wrong number of texts, then gives up", async () => {
    const short = fakeGroq((texts) => ({ texts: texts.slice(1) }));
    await expect(translateReport(report, "en", "sv", { groq: short })).rejects.toBeInstanceOf(GroqError);
    expect(short).toHaveBeenCalledTimes(2);

    let calls = 0;
    const flaky = fakeGroq((texts) => ({ texts: ++calls === 1 ? [] : swedish(texts) }));
    const out = await translateReport(report, "en", "sv", { groq: flaky });
    expect(out.tools[0].verdict).toBe("SV:Do not use.");
  });

  it("asks for Swedish explicitly and gives rule titles in the target language", () => {
    const groq = fakeGroq((texts) => ({ texts: swedish(texts) }));
    return translateReport(report, "en", "sv", { groq }).then(() => {
      const system = groq.mock.calls[0][0].messages[0].content;
      expect(system).toContain("to Swedish");
      expect(system).toContain("ni/er");
      const [rule] = localizedRegulations(["CN-NIL-7"], "sv");
      expect(rule.id).toBe("CN-NIL-7");
      expect(rule.title).not.toBe(localizedRegulations(["CN-NIL-7"], "en")[0].title);
    });
  });
});

describe("answer language in the analysis prompt", () => {
  it("tells the model to answer in Swedish first and last", () => {
    const system = systemPrompt("sv");
    expect(system.startsWith("ANSWER IN SWEDISH")).toBe(true);
    expect(system.trimEnd().endsWith("Svara på svenska.")).toBe(true);
    const user = userPrompt({
      tools: "",
      regulations: "",
      incidents: "",
      vulnerabilities: "",
      policy: "x",
      policyTrimmed: false,
      locale: "sv",
    });
    expect(user).toContain("ANSWER IN SWEDISH");
    expect(systemPrompt("en")).not.toContain("SWEDISH");
  });
});

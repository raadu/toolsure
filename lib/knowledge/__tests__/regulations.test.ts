import { describe, expect, it } from "vitest";
import {
  buildRegulationContext,
  REGULATIONS,
  resolveRegulations,
  selectRegulations,
  usageTags,
  verifyAssessmentRegulations,
  verifyRegulationCitations,
} from "../regulations";

const ids = (tools: { tool: string; usage?: string }[], policyText?: string) =>
  selectRegulations({ tools, policyText }).selected.map((r) => r.id);

describe("regulations data", () => {
  it("has unique ids, both languages and valid dates", () => {
    expect(new Set(REGULATIONS.map((r) => r.id)).size).toBe(REGULATIONS.length);
    for (const r of REGULATIONS) {
      expect(r.title.sv && r.title.en && r.summary.sv && r.summary.en, r.id).toBeTruthy();
      expect(r.appliesFrom, r.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.url, r.id).toMatch(/^https:\/\//);
      expect(r.triggers.length, r.id).toBeGreaterThan(0);
    }
  });

  it("uses the AI Act dates as amended by Regulation (EU) 2026/1744", () => {
    expect(resolveRegulations(["AIA-ANNEX-III-4"])[0].appliesFrom).toBe("2027-12-02");
    expect(resolveRegulations(["AIA-26"])[0].appliesFrom).toBe("2027-12-02");
    expect(resolveRegulations(["AIA-50"])[0].appliesFrom).toBe("2026-08-02");
  });
});

describe("selecting rules", () => {
  it("always includes the GDPR and AI Act basics", () => {
    const selected = ids([{ tool: "claude" }]);
    for (const id of ["GDPR-5", "GDPR-28", "GDPR-44", "AIA-4", "AIA-50"]) expect(selected).toContain(id);
    expect(selected).not.toContain("AIA-ANNEX-III-4");
  });

  it("adds the Data Privacy Framework for US tools and Chinese law for Chinese tools", () => {
    expect(ids([{ tool: "chatgpt" }])).toContain("GDPR-45-DPF");
    expect(ids([{ tool: "chatgpt" }])).not.toContain("CN-NIL-7");
    expect(ids([{ tool: "deepseek" }])).toContain("CN-NIL-7");
    expect(ids([{ tool: "qwen" }])).not.toContain("GDPR-45-DPF");
  });

  it("adds high-risk employment rules for HR use, in Swedish or English", () => {
    for (const usage of ["Screen CVs of job applicants", "Sålla ansökningar vid rekrytering"]) {
      const selected = ids([{ tool: "chatgpt", usage }]);
      expect(selected[0], usage).toBe("GDPR-9"); // specific rules come first
      for (const id of ["AIA-ANNEX-III-4", "AIA-26", "GDPR-22", "GDPR-35"]) expect(selected, usage).toContain(id);
    }
  });

  it("finds HR signals in the policy text too", () => {
    expect(ids([{ tool: "gemini" }], "AI får inte användas vid rekrytering utan godkännande.")).toContain("AIA-ANNEX-III-4");
  });

  it("does not read 'personal data' as HR", () => {
    expect(usageTags("Summarize emails containing personal data")).toEqual([]);
    expect(usageTags("Patient notes")).toEqual(["sensitive"]);
  });
});

describe("prompt context", () => {
  it("builds a fenced block in the chosen language with status per rule", () => {
    const ctx = buildRegulationContext({
      tools: [{ tool: "deepseek", usage: "rekrytering" }],
      lang: "sv",
      today: "2026-12-04",
    });
    expect(ctx.block.startsWith("<regulations")).toBe(true);
    expect(ctx.block.endsWith("</regulations>")).toBe(true);
    expect(ctx.block).toContain("[AIA-ANNEX-III-4] EU AI Act Art. 6(2), Annex III point 4 | from 2027-12-02 |");
    expect(ctx.block).toContain("[GDPR-28] GDPR Art. 28 | applies | Personuppgiftsbiträdesavtal");
    expect(ctx.allowedIds.has("CN-NIL-7")).toBe(true);
    expect(ctx.block.length).toBeLessThanOrEqual(8000);
  });

  it("stays within the budget and only allows ids it kept", () => {
    const ctx = buildRegulationContext({ tools: [{ tool: "chatgpt", usage: "hiring" }], maxChars: 900 });
    expect(ctx.block.length).toBeLessThanOrEqual(900);
    expect(ctx.block).toContain("context budget reached");
    expect([...ctx.allowedIds].every((id) => ctx.block.includes(`[${id}]`))).toBe(true);
  });
});

describe("citation checks", () => {
  const allowed = new Set(["GDPR-28", "AIA-4"]);

  it("keeps supplied ids and rejects the rest", () => {
    expect(verifyRegulationCitations(["gdpr-28", "GDPR-28", "GDPR-99", 7], allowed)).toEqual({
      valid: ["GDPR-28"],
      rejected: ["GDPR-99", "7"],
    });
  });

  it("cleans every risk in an assessment", () => {
    const { assessment, rejected } = verifyAssessmentRegulations(
      { tools: [{ risks: [{ regulationIds: ["AIA-4", "AIA-999"] }, { regulationIds: undefined }] }] },
      allowed,
    );
    expect(assessment.tools?.[0].risks?.map((r) => r.regulationIds)).toEqual([["AIA-4"], []]);
    expect(rejected).toEqual(["AIA-999"]);
  });
});

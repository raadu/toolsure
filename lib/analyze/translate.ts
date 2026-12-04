/**
 * Translates a finished report into the other UI language.
 *
 * The policy is gone by then (it is deleted once the report exists), so the
 * report is not made again: only its own sentences are sent to the model, as a
 * numbered list, and the answers are put back into the same structure. Ids,
 * risk levels, categories, citations and policy quotes are never sent and so
 * cannot change. EU rule titles come from data/regulations.json, which already
 * has both languages.
 */
import { getRegulation, type Lang } from "@/lib/knowledge/regulations";
import { GroqError, type GroqResult } from "./errors";
import type { ChatMessage } from "./prompt";
import { estimateTokens } from "./prompt";
import type { SourceRegulation } from "./run";
import type { Report } from "./schema";

const LANGUAGE: Record<Lang, string> = { sv: "Swedish", en: "English" };

export const TRANSLATION_JSON_SCHEMA = {
  type: "object",
  properties: { texts: { type: "array", items: { type: "string" } } },
  required: ["texts"],
  additionalProperties: false,
} as const;

/** Every sentence in the report, in a fixed order. */
export function collectTexts(report: Report): string[] {
  const texts = [report.summary.headline, ...report.summary.topActions];
  for (const tool of report.tools) {
    texts.push(tool.verdict);
    for (const risk of tool.risks) texts.push(risk.title, risk.explanation);
    texts.push(...tool.actions);
    for (const alt of tool.alternatives) texts.push(alt.name, alt.why);
  }
  return texts;
}

/** The same report with its sentences replaced, in the order of collectTexts. */
export function applyTexts(report: Report, texts: readonly string[]): Report {
  if (texts.length !== collectTexts(report).length) throw new Error("text count mismatch");
  let i = 0;
  const next = () => texts[i++];
  return {
    summary: {
      overallRisk: report.summary.overallRisk,
      headline: next(),
      topActions: report.summary.topActions.map(next),
    },
    tools: report.tools.map((tool) => {
      const verdict = next();
      const risks = tool.risks.map((risk) => ({ ...risk, title: next(), explanation: next() }));
      const actions = tool.actions.map(next);
      const alternatives = tool.alternatives.map(() => ({ name: next(), why: next() }));
      return { ...tool, verdict, risks, actions, alternatives };
    }),
  };
}

/** The EU rules behind a report, with titles in the given language. */
export function localizedRegulations(ids: readonly string[], lang: Lang): SourceRegulation[] {
  return ids.flatMap((id) => {
    const r = getRegulation(id);
    return r
      ? [{ id: r.id, law: r.law, reference: r.reference, appliesFrom: r.appliesFrom, title: r.title[lang], summary: r.summary[lang], url: r.url }]
      : [];
  });
}

export function translationMessages(texts: readonly string[], from: Lang, to: Lang): ChatMessage[] {
  return [
    {
      role: "system",
      content: [
        `You translate an AI-tool risk report for a company from ${LANGUAGE[from]} to ${LANGUAGE[to]}.`,
        `You get a JSON array of ${texts.length} strings. Answer with {"texts": [...]} holding exactly ${texts.length} strings, in the same order, one translation per input string.`,
        "Translate faithfully and in plain, clear language. Do not add, drop, merge or explain anything.",
        "Keep unchanged: product and company names (ChatGPT, Microsoft 365 Copilot, OpenAI…), law references (GDPR Art. 28, AI Act Art. 4…), CVE ids, codes in square brackets such as [EMAIL_1], numbers and dates.",
        to === "sv" ? "Address the company with ni/er, as Swedish business texts do." : "Use British English spelling.",
      ].join("\n"),
    },
    { role: "user", content: JSON.stringify(texts) },
  ];
}

export type TranslateDeps = {
  groq: (options: { messages: ChatMessage[]; schema: Record<string, unknown>; maxTokens: number }) => Promise<GroqResult>;
};

/** Translates the report; one retry if the model answers with the wrong shape. */
export async function translateReport(report: Report, from: Lang, to: Lang, deps: TranslateDeps): Promise<Report> {
  const texts = collectTexts(report);
  if (from === to || texts.length === 0) return report;
  const maxTokens = Math.min(4500, Math.ceil(estimateTokens(JSON.stringify(texts)) * 1.6) + 400);

  for (let attempt = 0; attempt < 2; attempt++) {
    let content: string;
    try {
      ({ content } = await deps.groq({ messages: translationMessages(texts, from, to), schema: TRANSLATION_JSON_SCHEMA, maxTokens }));
    } catch (error) {
      if (error instanceof GroqError && error.kind === "bad-output" && attempt === 0) continue;
      throw error;
    }
    try {
      const parsed = JSON.parse(content) as { texts?: unknown };
      const out = parsed.texts;
      if (Array.isArray(out) && out.length === texts.length && out.every((t) => typeof t === "string" && t.trim())) {
        return applyTexts(report, out as string[]);
      }
    } catch {
      // fall through to the retry
    }
  }
  throw new GroqError("bad-output");
}

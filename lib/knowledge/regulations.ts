/**
 * EU rules (and a few other laws) the AI report is grounded in, from the
 * curated data/regulations.json (docs/PLAN.md §5a).
 *
 * Flow, mirroring incident-context.ts:
 *   1. buildRegulationContext(...) -> prompt block + allowed IDs
 *   2. add REGULATION_PROMPT_RULES to the system prompt, `block` to the context
 *   3. after the LLM answers: verifyRegulationCitations(output, allowedIds)
 *   4. the UI resolves the surviving IDs with resolveRegulations(...)
 *
 * Safe to import on the server only (route handlers, scripts): the client
 * should use `import type`.
 */
import { AI_TOOLS } from "@/data/tools";
import data from "@/data/regulations.json";

export type Law = "gdpr" | "ai-act" | "nis2" | "non-eu";
export type Lang = "sv" | "en";

/** "always", "country:CN", "usage:hr"... see USAGE_KEYWORDS. */
export type Trigger = string;

export interface Regulation {
  id: string;
  law: Law;
  reference: string;
  /** ISO date the rule starts (or started) to apply. */
  appliesFrom: string;
  triggers: Trigger[];
  url: string;
  title: Record<Lang, string>;
  summary: Record<Lang, string>;
}

export const REGULATIONS_META = data.meta;
export const REGULATIONS = data.regulations as Regulation[];

const byId = new Map(REGULATIONS.map((r) => [r.id, r]));
export const getRegulation = (id: string) => byId.get(id);

export const LAW_NAMES: Record<Law, Record<Lang, string>> = {
  gdpr: { en: "GDPR", sv: "GDPR (dataskyddsförordningen)" },
  "ai-act": { en: "EU AI Act", sv: "EU:s AI-förordning" },
  nis2: { en: "NIS2", sv: "NIS2" },
  "non-eu": { en: "Non-EU law", sv: "Lag utanför EU" },
};

/**
 * Words in the intended use (or the policy) that pull in extra rules.
 * Matched as word starts, case-insensitive, Swedish and English.
 */
export const USAGE_KEYWORDS: Record<string, string[]> = {
  hr: [
    "recruit", "rekryt", "hiring", "hire", "applicant", "candidate", "kandidat", "sökande", "cv", "resume",
    "job ad", "jobbannons", "platsannons", "interview", "intervju", "employee", "anställd", "medarbetare",
    // Not "personal": in English that is "personal data", not staff.
    "personalen", "personalavdelning", "personalchef", "hr", "performance review", "medarbetarsamtal", "promotion", "befordr", "dismiss", "uppsägning",
    "workforce", "staff monitoring", "övervakning av personal",
  ],
  sensitive: [
    "health", "hälsa", "medical", "medicinsk", "sick", "sjuk", "patient", "diagnos", "trade union", "fackförening",
    "religion", "ethnic", "etnisk", "biometric", "biometri", "sexual", "sexuell",
  ],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const USAGE_PATTERNS = Object.fromEntries(
  Object.entries(USAGE_KEYWORDS).map(([tag, words]) => [
    tag,
    new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.map(escape).join("|")})`, "iu"),
  ]),
);

/** Usage tags ("hr", "sensitive") found in free text. */
export const usageTags = (text: string | undefined): string[] =>
  text ? Object.keys(USAGE_PATTERNS).filter((tag) => USAGE_PATTERNS[tag].test(text)) : [];

export interface RegulationToolInput {
  /** Tool id from data/tools.ts ("deepseek"). Unknown ids still get the baseline rules. */
  tool: string;
  usage?: string;
}

export interface RegulationContextOptions {
  tools: readonly RegulationToolInput[];
  /** Redacted policy text. Used locally for keyword matching only. */
  policyText?: string;
  /** Language of the summaries in the block. Default "en"; the model still answers in the user's language. */
  lang?: Lang;
  /** Used to say whether a rule applies yet. Default: today. */
  today?: string;
  /** Hard cap on the block size in characters. Default 8000 (≈2k tokens, PLAN §5d). Fines are cut first. */
  maxChars?: number;
}

export interface RegulationContext {
  block: string;
  /** Regulation IDs ("GDPR-28") the model may cite. */
  allowedIds: Set<string>;
  /** The selected rules, in prompt order. */
  selected: Regulation[];
  /** Why each rule was selected, for debugging and tests. */
  reasons: Record<string, Trigger[]>;
  estimatedTokens: number;
}

/** Which triggers are active for these tools and texts. */
export function activeTriggers(options: Pick<RegulationContextOptions, "tools" | "policyText">): Set<Trigger> {
  const active = new Set<Trigger>(["always"]);
  for (const input of options.tools) {
    const country = AI_TOOLS.find((t) => t.id === input.tool)?.country;
    if (country) active.add(`country:${country}`);
    for (const tag of usageTags(input.usage)) active.add(`usage:${tag}`);
  }
  for (const tag of usageTags(options.policyText)) active.add(`usage:${tag}`);
  return active;
}

/** Rules that apply to this selection, most specific first (they matter most to the reader). */
export function selectRegulations(options: Pick<RegulationContextOptions, "tools" | "policyText">) {
  const active = activeTriggers(options);
  const reasons: Record<string, Trigger[]> = {};
  const selected = REGULATIONS.filter((r) => {
    const hits = r.triggers.filter((t) => active.has(t));
    if (hits.length) reasons[r.id] = hits;
    return hits.length > 0;
  });
  const specific = (r: Regulation) => (reasons[r.id].includes("always") ? 1 : 0);
  // Stable sort: specific rules first, then the file order, which puts the most
  // useful rules first and the fines last (they are cut first when over budget).
  selected.sort((a, b) => specific(a) - specific(b));
  return { selected, reasons };
}

export const REGULATION_PROMPT_RULES = [
  "EU rules and related laws are provided inside <regulations>. Base legal statements ONLY on them, cite them with their exact ID in regulationIds (e.g. \"GDPR-28\"), and never invent articles, dates, fines or IDs.",
  "Respect each rule's status: 'applies' rules are in force now; for 'from <date>' rules, say when they start to apply. Some rules are marked 'only if' a condition holds: say that condition instead of assuming it.",
  "This is guidance, not legal advice. Do not state that the company is in breach; describe the risk and what to check or do.",
].join("\n");

const sanitize = (text: string) => text.replace(/[<>{}`]/g, "").replace(/\s+/g, " ").trim();

const formatLine = (r: Regulation, lang: Lang, today: string) => {
  const status = r.appliesFrom <= today ? "applies" : `from ${r.appliesFrom}`;
  return `[${r.id}] ${LAW_NAMES[r.law].en} ${r.reference} | ${status} | ${sanitize(r.title[lang])}: ${sanitize(r.summary[lang])}`;
};

export function buildRegulationContext(options: RegulationContextOptions): RegulationContext {
  const lang = options.lang ?? "en";
  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const maxChars = options.maxChars ?? 8000;
  const { selected, reasons } = selectRegulations(options);

  const open = `<regulations checked="${REGULATIONS_META.checkedOn}" lang="${lang}">`;
  const close = "</regulations>";
  const omittedNote = "(more rules omitted: context budget reached)";
  let used = open.length + close.length + omittedNote.length + 3;
  const lines: string[] = [];
  const kept: Regulation[] = [];
  for (const r of selected) {
    const line = formatLine(r, lang, today);
    if (used + line.length + 1 > maxChars) break;
    used += line.length + 1;
    lines.push(line);
    kept.push(r);
  }
  const omitted = kept.length < selected.length;
  const block = kept.length ? [open, ...lines, ...(omitted ? [omittedNote] : []), close].join("\n") : "";

  return {
    block,
    allowedIds: new Set(kept.map((r) => r.id)),
    selected: kept,
    reasons,
    estimatedTokens: Math.ceil(block.length / 4),
  };
}

/** "gdpr-28", " GDPR-28 " -> "GDPR-28". Anything that is not a string -> null. */
const normalizeId = (value: unknown) => (typeof value === "string" ? value.trim().toUpperCase() : null);

/** Keeps only regulation IDs that were actually supplied to the model. */
export function verifyRegulationCitations(cited: readonly unknown[], allowedIds: ReadonlySet<string>) {
  const valid: string[] = [];
  const rejected: string[] = [];
  for (const raw of cited) {
    const id = normalizeId(raw);
    if (id && allowedIds.has(id)) {
      if (!valid.includes(id)) valid.push(id);
    } else {
      rejected.push(String(raw));
    }
  }
  return { valid, rejected };
}

/**
 * Applies verifyRegulationCitations to every `regulationIds` array in an LLM
 * assessment (`{ tools: [{ risks: [{ regulationIds }] }] }`). Returns a new object.
 */
export function verifyAssessmentRegulations<
  T extends { tools?: Array<{ risks?: Array<{ regulationIds?: unknown[] }> }> },
>(assessment: T, allowedIds: ReadonlySet<string>): { assessment: T; rejected: string[] } {
  const rejected: string[] = [];
  const tools = assessment.tools?.map((tool) => ({
    ...tool,
    risks: tool.risks?.map((risk) => {
      const check = verifyRegulationCitations(risk.regulationIds ?? [], allowedIds);
      rejected.push(...check.rejected);
      return { ...risk, regulationIds: check.valid };
    }),
  }));
  return { assessment: { ...assessment, tools } as T, rejected };
}

/** Resolves verified IDs to rules for display (title, summary and source link). */
export const resolveRegulations = (ids: readonly string[]): Regulation[] =>
  ids.map((id) => byId.get(id.trim().toUpperCase())).filter((r): r is Regulation => r !== undefined);

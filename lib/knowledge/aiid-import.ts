/**
 * Pure transform functions for the AIID import (no file or network access).
 * Used by scripts/import-aiid.ts and covered by unit tests.
 */
import {
  PROVIDERS,
  TECHNOLOGY_PATTERNS,
  TOOLS,
  citeUrl,
  matchesAlias,
  toEntitySlug,
} from "./aiid-catalog";
import { TECHNOLOGY_KINDS, type AiidIncident, type TechnologyKind } from "./incident-types";
import { isKnownRiskValue, mapRiskCategories } from "./risk-mapping";

/** One row from the "Incidents" sheet, keyed by header name. */
export type RawIncidentRow = Record<string, unknown>;

const PLACEHOLDERS = new Set(["", "none", "nan", "null", "n/a", "[]", "unclear"]);

/** Trimmed string, or null for empty/placeholder values. */
export const cleanText = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const text = (value instanceof Date ? value.toISOString() : String(value)).trim();
  return PLACEHOLDERS.has(text.toLowerCase()) ? null : text;
};

/** Parses a JSON-array cell (e.g. '["a","b"]'), tolerating plain strings. */
export const parseList = (value: unknown): string[] => {
  const text = cleanText(value);
  if (!text) return [];
  if (text.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return [...new Set(parsed.map(cleanText).filter((v): v is string => v !== null))];
      }
    } catch {
      // Fall through and treat as a single value.
    }
  }
  return [text];
};

/** "Openai, Chatgpt Users" -> ["openai", "chatgpt-users"]; drops "None". */
export const parseEntityList = (value: unknown): string[] => {
  const text = cleanText(value);
  if (!text) return [];
  const slugs = text
    .split(/,\s*/)
    .map(toEntitySlug)
    .filter((slug) => slug && slug !== "none");
  return [...new Set(slugs)];
};

export const toIsoDate = (value: unknown): string | null => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = cleanText(value);
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
};

/**
 * Technology kinds from system slugs and title/description keywords. A
 * direct product match does not add the product's kinds by itself, since an
 * incident about ChatGPT images is not necessarily about agents.
 */
export const detectTechnologies = (
  slugs: readonly string[],
  text: string,
  products: readonly string[] = [],
): TechnologyKind[] => {
  const found = TECHNOLOGY_KINDS.filter((kind) => {
    const { slug, text: textPattern } = TECHNOLOGY_PATTERNS[kind];
    return slugs.some((s) => slug.some((p) => p.test(s))) || textPattern.test(text);
  });
  // Any catalog product is generative AI; fall back to its primary kind.
  if (found.length === 0 && products.length > 0) {
    const primary = TOOLS.find((t) => t.id === products[0])?.technologies[0];
    if (primary) return [primary];
  }
  return found;
};

const matchProviders = (slugs: readonly string[]) =>
  PROVIDERS.filter((p) => slugs.some((s) => matchesAlias(s, p.aliases))).map((p) => p.id);

export const normalizeIncidentRow = (row: RawIncidentRow): AiidIncident | null => {
  const id = Number(row["Incident ID"]);
  const date = toIsoDate(row["date"]);
  const title = cleanText(row["title"]);
  if (!Number.isInteger(id) || id <= 0 || !date || !title) return null;

  const developers = parseEntityList(row["developer"]);
  const deployers = parseEntityList(row["deployer"]);
  const implicatedSystems = parseEntityList(row["Implicated Systems"]);
  const harmedParties = parseEntityList(row["harmed"]);
  const description = cleanText(row["description"]) ?? "";

  const riskDomain = cleanText(row["Risk Domain"]);
  const riskSubdomain = cleanText(row["Risk Subdomain"]);
  const technicalFailures = parseList(row["Technical Failure"]);

  const allSystemSlugs = [...developers, ...deployers, ...implicatedSystems];
  const products = TOOLS.filter((t) =>
    allSystemSlugs.some((s) => matchesAlias(s, t.aliases)),
  ).map((t) => t.id);

  const technologies = detectTechnologies(allSystemSlugs, `${title} ${description}`, products);

  const reportCount = Number(row["report_count"]);
  const sources = (cleanText(row["Data Sources"]) ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    id,
    date,
    title,
    description,
    developers,
    deployers,
    implicatedSystems,
    harmedParties,
    providers: {
      developer: matchProviders(developers),
      deployer: matchProviders(deployers),
      implicated: matchProviders(implicatedSystems),
    },
    products,
    reportCount: Number.isFinite(reportCount) ? reportCount : 0,
    classification: {
      sources,
      riskDomain,
      riskSubdomain,
      responsibleEntity: cleanText(row["Responsible Entity"]),
      intent: cleanText(row["Intent"]),
      timing: cleanText(row["Timing"]),
      aiGoals: parseList(row["AI Goal"]),
      technicalFailures,
      potentialTechnicalFailures: parseList(row["Technical Failure (Potential)"]),
      sectors: [...new Set(parseList(row["Sector of Deployment"]).map((s) => s.toLowerCase()))],
      autonomyLevel: cleanText(row["Autonomy Level"]),
    },
    riskCategories: mapRiskCategories({ riskDomain, riskSubdomain, technicalFailures }),
    technologies,
    url: citeUrl(id),
  };
};

export const incidentProviderIds = (incident: AiidIncident) => [
  ...new Set([
    ...incident.providers.developer,
    ...incident.providers.deployer,
    ...incident.providers.implicated,
  ]),
];

/**
 * Deduplicates by incident ID. When an ID repeats, the most complete record
 * wins (classified over unclassified, then more reports), so the result does
 * not depend on row order.
 */
export const dedupeIncidents = (incidents: readonly AiidIncident[]) => {
  const byId = new Map<number, AiidIncident>();
  let duplicates = 0;
  const completeness = (i: AiidIncident) =>
    (i.classification.riskDomain ? 1000 : 0) + i.implicatedSystems.length * 10 + i.reportCount;
  for (const incident of incidents) {
    const existing = byId.get(incident.id);
    if (!existing) {
      byId.set(incident.id, incident);
      continue;
    }
    duplicates++;
    if (completeness(incident) > completeness(existing)) byId.set(incident.id, incident);
  }
  return {
    incidents: [...byId.values()].sort((a, b) => a.id - b.id),
    duplicates,
  };
};

/** Technology kinds that make a non-catalog incident "similar" evidence. */
const SIMILAR_KINDS: readonly TechnologyKind[] = ["llm", "agent", "transcription"];

/**
 * Keep incidents that involve a catalog provider, plus LLM / agent /
 * transcription incidents from `similarSince` on (used as "similar
 * technology" evidence). Similar-only image/voice incidents are dropped:
 * they are dominated by third-party deepfake scams, which say little about a
 * company's own use of an AI tool.
 */
export const isRelevantForToolSure = (incident: AiidIncident, similarSince = "2022-01-01") =>
  incidentProviderIds(incident).length > 0 ||
  (incident.date >= similarSince &&
    incident.technologies.some((kind) => SIMILAR_KINDS.includes(kind)));

export interface ImportSummary {
  rowsRead: number;
  invalidRows: number;
  duplicateIds: number;
  uniqueIncidents: number;
  includedIncidents: number;
  providerIncidents: number;
  similarOnlyIncidents: number;
  unclassifiedIncluded: number;
  unmappedRiskValues: string[];
  providerCoverage: Array<{
    providerId: string;
    name: string;
    total: number;
    developer: number;
    deployer: number;
    implicated: number;
    classified: number;
  }>;
  toolCoverage: Array<{ toolId: string; name: string; total: number }>;
  /** Frequent unmatched developer/deployer slugs among generative-AI incidents. */
  topUnmatchedEntities: Array<{ slug: string; count: number }>;
}

export const summarizeImport = (args: {
  rowsRead: number;
  invalidRows: number;
  duplicateIds: number;
  unique: readonly AiidIncident[];
  included: readonly AiidIncident[];
}): ImportSummary => {
  const { included } = args;
  const unmapped = new Set<string>();
  const unmatchedCounts = new Map<string, number>();
  const knownSlug = (slug: string) => PROVIDERS.some((p) => matchesAlias(slug, p.aliases));

  for (const i of args.unique) {
    const { riskDomain, riskSubdomain } = i.classification;
    if (!isKnownRiskValue(riskDomain, riskSubdomain)) {
      unmapped.add(`${riskDomain ?? "-"} / ${riskSubdomain ?? "-"}`);
    }
    if (i.technologies.length === 0) continue;
    for (const slug of new Set([...i.developers, ...i.deployers])) {
      if (!knownSlug(slug)) unmatchedCounts.set(slug, (unmatchedCounts.get(slug) ?? 0) + 1);
    }
  }

  return {
    rowsRead: args.rowsRead,
    invalidRows: args.invalidRows,
    duplicateIds: args.duplicateIds,
    uniqueIncidents: args.unique.length,
    includedIncidents: included.length,
    providerIncidents: included.filter((i) => incidentProviderIds(i).length > 0).length,
    similarOnlyIncidents: included.filter((i) => incidentProviderIds(i).length === 0).length,
    unclassifiedIncluded: included.filter((i) => !i.classification.riskDomain).length,
    unmappedRiskValues: [...unmapped],
    providerCoverage: PROVIDERS.map((p) => {
      const linked = included.filter((i) => incidentProviderIds(i).includes(p.id));
      return {
        providerId: p.id,
        name: p.name,
        total: linked.length,
        developer: linked.filter((i) => i.providers.developer.includes(p.id)).length,
        deployer: linked.filter((i) => i.providers.deployer.includes(p.id)).length,
        implicated: linked.filter((i) => i.providers.implicated.includes(p.id)).length,
        classified: linked.filter((i) => i.classification.riskDomain).length,
      };
    }),
    toolCoverage: TOOLS.map((t) => ({
      toolId: t.id,
      name: t.name,
      total: included.filter((i) => i.products.includes(t.id)).length,
    })),
    topUnmatchedEntities: [...unmatchedCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 25)
      .map(([slug, count]) => ({ slug, count })),
  };
};

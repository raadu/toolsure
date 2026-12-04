/**
 * Query, rank and profile AIID incidents for ToolSure.
 *
 * Works fully offline on the bundled snapshot (data/aiid-incidents.json).
 * Use it from server code (route handlers, server components, scripts): the
 * dataset is ~1 MB and should not be sent to the browser.
 *
 *   import { incidentIndex } from "@/lib/knowledge/incidents";
 *   incidentIndex.findRelevant({ toolId: "chatgpt", usage: "customer emails" });
 *   incidentIndex.getEvidenceProfile("anthropic");
 *
 * Nothing here produces a safety score. Incident counts depend on exposure
 * and media coverage, and zero incidents is not evidence of safety.
 */
import datasetJson from "@/data/aiid-incidents.json";
import {
  PROVIDERS,
  TOOLS,
  getProvider,
  getTool,
  resolveProviderId,
  resolveToolId,
} from "./aiid-catalog";
import { incidentProviderIds } from "./aiid-import";
import {
  TECHNOLOGY_KINDS,
  type AiidDataset,
  type AiidIncident,
  type MatchLevel,
  type ProviderRole,
  type RiskCategory,
  type TechnologyKind,
} from "./incident-types";
import { inferFocusCategories } from "./risk-mapping";

export type RiskCategoryOrUnknown = RiskCategory | "unknown";

export interface IncidentQuery {
  /** ToolSure provider ID or name ("openai", "OpenAI"). */
  provider?: string;
  /** ToolSure tool ID, tool name or AIID product slug ("chatgpt", "gpt-4o"). */
  product?: string;
  /** Limit provider matches to these roles. Default: all roles. */
  roles?: readonly ProviderRole[];
  /** Keep incidents in any of these categories ("unknown" = unclassified). */
  riskCategories?: readonly RiskCategoryOrUnknown[];
  /** Inclusive ISO dates (YYYY-MM-DD). */
  from?: string;
  to?: string;
  /** AIID "Sector of Deployment" values, case-insensitive substring match. */
  sectors?: readonly string[];
  /** AIID autonomy levels, e.g. "Autonomy1". */
  autonomyLevels?: readonly string[];
  technologies?: readonly TechnologyKind[];
  limit?: number;
}

/** Why an incident was considered relevant. UI/LLM can render these. */
export type RelevanceReason =
  | { type: "product"; toolId: string }
  | { type: "provider-role"; providerId: string; roles: ProviderRole[] }
  | { type: "similar-technology"; technologies: TechnologyKind[] }
  | { type: "usage-technology"; technologies: TechnologyKind[] }
  | { type: "risk-category"; categories: RiskCategory[] }
  | { type: "usage-terms"; terms: string[] }
  | { type: "sector"; sectors: string[] };

export interface RankedIncident {
  incident: AiidIncident;
  matchLevel: MatchLevel;
  /** The assessed provider's role(s) in the incident, if it was involved. */
  providerRoles: ProviderRole[];
  score: number;
  reasons: RelevanceReason[];
}

export interface RelevanceContext {
  toolId?: string;
  providerId?: string;
  /** Free-text intended usage, e.g. "summarize customer emails" (sv or en). */
  usage?: string;
  /** Redacted policy text; only used for local keyword matching. */
  policyText?: string;
  /** Explicit focus categories (added to those inferred from text). */
  focusCategories?: readonly RiskCategory[];
  /** Company sector, matched against AIID "Sector of Deployment". */
  sector?: string;
  /** Include other vendors' incidents with the same technology. Default true. */
  includeSimilar?: boolean;
  limit?: number;
}

export interface ProfileOptions extends Omit<RelevanceContext, "toolId" | "providerId"> {
  /**
   * Force how `subject` is interpreted. Needed when a tool and its provider
   * share an ID (e.g. "deepseek"). Default: provider IDs win, then tools.
   */
  subjectType?: "tool" | "provider";
}

export type DataQualityNote =
  | "no-recorded-incidents"
  | "few-incidents"
  | "many-unclassified"
  | "provider-level-only"
  | "broad-provider-scope"
  | "unknown-subject";

export interface EvidenceProfile {
  subject: {
    type: "tool" | "provider";
    id: string;
    name: string;
    providerId: string | null;
    providerName: string | null;
  };
  counts: {
    /** All incidents linked to the provider (or the tool, for tools). */
    total: number;
    /** Incidents naming the specific product (tools only). */
    productMatches: number;
    asDeveloper: number;
    asDeployer: number;
    /** Provider's system implicated, but not recorded as developer/deployer. */
    implicatedOnly: number;
    classified: number;
    unclassified: number;
    /** Incidents in the 24 months before the snapshot date. */
    recent: number;
  };
  riskDistribution: Array<{ category: RiskCategoryOrUnknown; count: number }>;
  /** Most frequent AIID (MIT) risk subdomains: documented failure types. */
  topFailureTypes: Array<{ subdomain: string; count: number }>;
  /** Confirmed GMF technical failures, where AIID has classified them. */
  technicalFailures: Array<{ failure: string; count: number }>;
  mostRelevant: RankedIncident[];
  recent: AiidIncident[];
  sources: Array<{ id: number; title: string; url: string }>;
  coverage: {
    snapshotDate: string;
    classifiedShare: number | null;
    scopeNote: string | null;
  };
  dataQualityNotes: DataQualityNote[];
}

// ---------------------------------------------------------------------------

const STOPWORDS = new Set(
  (
    "the and for with that this from into your our their about using use used will would should could have has " +
    "data tool tools company employees staff work team för och med att det som till från eller inte våra vår " +
    "använda används anställda företaget företag verktyg arbete inom samt"
  ).split(" "),
);

/** Swedish usage words translated so they can match English AIID text. */
const SV_TO_EN: Record<string, string> = {
  kund: "customer", kunder: "customers", kunddata: "customer", mejl: "email", "e-post": "email",
  möte: "meeting", möten: "meetings", kod: "code", källkod: "code", översättning: "translation",
  rekrytering: "hiring", ansökningar: "applicants", juridisk: "legal", avtal: "contract",
  avtalen: "contract", patienter: "patients", elever: "students", barn: "children",
  sammanfatta: "summarize", sammanfattning: "summary", bilder: "images", bild: "image",
  röst: "voice", inspelning: "recording", transkribering: "transcription", lösenord: "password",
  personuppgifter: "personal", hälsa: "health", ekonomi: "financial", marknadsföring: "marketing",
};

/** Bilingual (sv/en) usage phrases that indicate a technology kind. */
const USAGE_TECH_PATTERNS: Partial<Record<TechnologyKind, RegExp>> = {
  agent: /(?<!\p{L})(agents?|agentic|agentisk\p{L}*|autonom\p{L}*|automat\p{L}*)/iu,
  image: /(?<!\p{L})(images?|bild|bilder|illustration\p{L}*|logo\p{L}*)(?!\p{L})/iu,
  voice: /(?<!\p{L})(voice|röst\p{L}*)(?!\p{L})/iu,
  transcription: /(transcri|transkri|meeting|möte|möten|notes|anteckning)/iu,
};

export const extractUsageTerms = (text: string): string[] => {
  const words = text.toLowerCase().match(/[\p{L}][\p{L}\p{N}-]*/gu) ?? [];
  const terms = words
    .map((w) => SV_TO_EN[w] ?? w)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return [...new Set(terms)].slice(0, 25);
};

const stem = (term: string) => term.replace(/(ing|ers|er|es|s)$/u, "");

const incidentText = (i: AiidIncident) => `${i.title} ${i.description}`.toLowerCase();

const categoriesOf = (i: AiidIncident): RiskCategoryOrUnknown[] =>
  i.riskCategories.length ? i.riskCategories : ["unknown"];

const providerRolesFor = (i: AiidIncident, providerId: string): ProviderRole[] => {
  const roles: ProviderRole[] = [];
  if (i.providers.developer.includes(providerId)) roles.push("developer");
  if (i.providers.deployer.includes(providerId)) roles.push("deployer");
  if (i.providers.implicated.includes(providerId)) roles.push("implicated");
  return roles;
};

const byDateDesc = (a: AiidIncident, b: AiidIncident) =>
  b.date.localeCompare(a.date) || a.id - b.id;

const countBy = <T extends string>(values: T[]) => {
  const counts = new Map<T, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

const shiftMonths = (isoDate: string, months: number) => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
};

// ---------------------------------------------------------------------------

export function createIncidentIndex(dataset: AiidDataset) {
  const incidents = [...dataset.incidents].sort(byDateDesc);
  const byId = new Map(incidents.map((i) => [i.id, i]));
  // Deterministic "now": the snapshot date, falling back to the newest incident.
  const referenceDate =
    /^\d{4}-\d{2}-\d{2}$/.test(dataset.meta.snapshotDate)
      ? dataset.meta.snapshotDate
      : (incidents[0]?.date ?? "1970-01-01");

  /** Plain filtering, newest first. Unknown provider/product -> []. */
  function query(q: IncidentQuery = {}): AiidIncident[] {
    const providerId = q.provider ? resolveProviderId(q.provider) : undefined;
    const toolId = q.product ? resolveToolId(q.product) : undefined;
    if ((q.provider && !providerId) || (q.product && !toolId)) return [];
    const roles = q.roles?.length ? q.roles : null;
    const sectors = q.sectors?.map((s) => s.toLowerCase());
    const autonomy = q.autonomyLevels?.map((s) => s.toLowerCase());

    const result = incidents.filter((i) => {
      if (toolId && !i.products.includes(toolId)) return false;
      if (providerId) {
        const matched = providerRolesFor(i, providerId);
        if (!matched.length || (roles && !matched.some((r) => roles.includes(r)))) return false;
      }
      if (q.riskCategories?.length && !categoriesOf(i).some((c) => q.riskCategories!.includes(c))) {
        return false;
      }
      if (q.from && i.date < q.from) return false;
      if (q.to && i.date > q.to) return false;
      if (sectors?.length && !i.classification.sectors.some((s) => sectors.some((f) => s.includes(f)))) {
        return false;
      }
      if (autonomy?.length && !autonomy.includes(i.classification.autonomyLevel?.toLowerCase() ?? "")) {
        return false;
      }
      if (q.technologies?.length && !i.technologies.some((t) => q.technologies!.includes(t))) {
        return false;
      }
      return true;
    });
    return q.limit ? result.slice(0, q.limit) : result;
  }

  /**
   * Deterministic relevance ranking. Score components (higher = better):
   *  match level   product 60 | provider 35 | similar 12
   *  provider role developer 12 | deployer 8 | implicated only 4
   *  same tech     +8 for provider-level incidents sharing the tool's tech
   *  focus risk    +14 per matched category (max 2)
   *  usage terms   +3 per term found in title/description (max 4)
   *  usage tech    +6 if the usage mentions a technology kind the incident
   *                involves (e.g. "agent"); helps unclassified incidents
   *  sector        +6
   *  recency       +12 within 1 year of the snapshot, -2 per extra year
   *  reports       +0..6 (log of AIID report count)
   *  classified    +2
   * Ties: newest first, then lowest ID. Similar-technology incidents are
   * capped at a third of the results so they never crowd out direct evidence.
   */
  function findRelevant(ctx: RelevanceContext): RankedIncident[] {
    const tool = ctx.toolId ? getTool(resolveToolId(ctx.toolId) ?? "") : undefined;
    if (ctx.toolId && !tool) return [];
    const providerId = tool?.providerId ?? (ctx.providerId ? resolveProviderId(ctx.providerId) : undefined);
    if (!tool && !providerId) return [];

    const text = [ctx.usage, ctx.policyText].filter(Boolean).join("\n");
    const focus = [...new Set([...(ctx.focusCategories ?? []), ...inferFocusCategories(text)])];
    const terms = extractUsageTerms(ctx.usage ?? "");
    const usageTech = TECHNOLOGY_KINDS.filter((k) => USAGE_TECH_PATTERNS[k]?.test(ctx.usage ?? ""));
    const sector = ctx.sector?.toLowerCase();
    const toolTech = tool?.technologies ?? [];
    const includeSimilar = ctx.includeSimilar ?? true;
    const limit = ctx.limit ?? 10;

    const ranked: RankedIncident[] = [];
    for (const incident of incidents) {
      const reasons: RelevanceReason[] = [];
      let score = 0;
      let matchLevel: MatchLevel | null = null;
      const roles = providerId ? providerRolesFor(incident, providerId) : [];
      const sharedTech = incident.technologies.filter((t) => toolTech.includes(t));

      if (tool && incident.products.includes(tool.id)) {
        matchLevel = "product";
        score += 60;
        reasons.push({ type: "product", toolId: tool.id });
      } else if (roles.length) {
        matchLevel = "provider";
        score += 35;
        if (tool && sharedTech.length) score += 8;
      } else if (tool && includeSimilar && sharedTech.length) {
        matchLevel = "similar";
        score += 12;
        reasons.push({ type: "similar-technology", technologies: sharedTech });
      }
      if (!matchLevel) continue;

      if (roles.length && providerId) {
        score += roles.includes("developer") ? 12 : roles.includes("deployer") ? 8 : 4;
        reasons.push({ type: "provider-role", providerId, roles });
      }

      const matchedCategories = incident.riskCategories.filter((c) => focus.includes(c));
      if (matchedCategories.length) {
        score += 14 * Math.min(2, matchedCategories.length);
        reasons.push({ type: "risk-category", categories: matchedCategories });
      }

      if (terms.length) {
        const haystack = incidentText(incident);
        const hits = terms.filter((t) => haystack.includes(stem(t))).slice(0, 4);
        if (hits.length) {
          score += 3 * hits.length;
          reasons.push({ type: "usage-terms", terms: hits });
        }
      }

      const techHits = incident.technologies.filter((t) => usageTech.includes(t));
      if (techHits.length) {
        score += 6;
        reasons.push({ type: "usage-technology", technologies: techHits });
      }

      if (sector) {
        const hits = incident.classification.sectors.filter((s) => s.includes(sector) || sector.includes(s));
        if (hits.length) {
          score += 6;
          reasons.push({ type: "sector", sectors: hits });
        }
      }

      const yearsAgo = Math.max(
        0,
        (Date.parse(referenceDate) - Date.parse(incident.date)) / (365.25 * 24 * 3600 * 1000),
      );
      score += Math.max(0, 12 - 2 * Math.max(0, Math.floor(yearsAgo)));
      score += Math.min(6, Math.round(Math.log2(incident.reportCount + 1) * 1.5));
      if (incident.classification.riskDomain) score += 2;

      ranked.push({ incident, matchLevel, providerRoles: roles, score, reasons });
    }

    ranked.sort((a, b) => b.score - a.score || byDateDesc(a.incident, b.incident));

    const maxSimilar = Math.max(1, Math.floor(limit / 3));
    const out: RankedIncident[] = [];
    let similar = 0;
    for (const r of ranked) {
      if (out.length >= limit) break;
      if (r.matchLevel === "similar") {
        if (similar >= maxSimilar) continue;
        similar++;
      }
      out.push(r);
    }
    return out;
  }

  /** Evidence profile for a tool ID/name or provider ID/name. */
  function getEvidenceProfile(subject: string, options: ProfileOptions = {}): EvidenceProfile {
    const { subjectType, ...ctx } = options;
    const isProviderId = PROVIDERS.some((p) => p.id === subject);
    const toolId =
      subjectType === "provider" || (subjectType !== "tool" && isProviderId)
        ? undefined
        : resolveToolId(subject);
    const tool = toolId ? getTool(toolId) : undefined;
    const providerId =
      tool?.providerId ?? (subjectType === "tool" ? undefined : resolveProviderId(subject));
    const provider = providerId ? getProvider(providerId) : undefined;

    const providerIncidents = providerId
      ? incidents.filter((i) => incidentProviderIds(i).includes(providerId))
      : [];
    const productIncidents = tool ? incidents.filter((i) => i.products.includes(tool.id)) : [];
    // For a tool, the evidence base is product + provider incidents (deduped).
    const base = tool
      ? [...new Map([...productIncidents, ...providerIncidents].map((i) => [i.id, i])).values()].sort(byDateDesc)
      : providerIncidents;

    const roleCount = (role: ProviderRole) =>
      providerId ? base.filter((i) => providerRolesFor(i, providerId).includes(role)).length : 0;
    const classified = base.filter((i) => i.classification.riskDomain).length;
    const recentFrom = shiftMonths(referenceDate, -24);

    const mostRelevant = tool || providerId
      ? findRelevant({ ...ctx, toolId: tool?.id, providerId, includeSimilar: false, limit: ctx.limit ?? 5 })
      : [];

    const notes: DataQualityNote[] = [];
    if (!tool && !provider) notes.push("unknown-subject");
    if (base.length === 0) notes.push("no-recorded-incidents");
    else if (base.length < 5) notes.push("few-incidents");
    if (base.length && classified / base.length < 0.7) notes.push("many-unclassified");
    if (tool && productIncidents.length === 0 && providerIncidents.length > 0) notes.push("provider-level-only");
    if (provider?.scopeNote) notes.push("broad-provider-scope");

    return {
      subject: {
        type: tool ? "tool" : "provider",
        id: tool?.id ?? providerId ?? subject,
        name: tool?.name ?? provider?.name ?? subject,
        providerId: providerId ?? null,
        providerName: provider?.name ?? null,
      },
      counts: {
        total: base.length,
        productMatches: productIncidents.length,
        asDeveloper: roleCount("developer"),
        asDeployer: roleCount("deployer"),
        implicatedOnly: providerId
          ? base.filter((i) => {
              const r = providerRolesFor(i, providerId);
              return r.length === 1 && r[0] === "implicated";
            }).length
          : 0,
        classified,
        unclassified: base.length - classified,
        recent: base.filter((i) => i.date >= recentFrom).length,
      },
      riskDistribution: countBy(base.flatMap(categoriesOf)).map(([category, count]) => ({ category, count })),
      topFailureTypes: countBy(
        base.map((i) => i.classification.riskSubdomain).filter((s): s is string => !!s),
      )
        .slice(0, 5)
        .map(([subdomain, count]) => ({ subdomain, count })),
      technicalFailures: countBy(base.flatMap((i) => i.classification.technicalFailures))
        .slice(0, 5)
        .map(([failure, count]) => ({ failure, count })),
      mostRelevant,
      recent: base.slice(0, 5),
      sources: [...new Map([...mostRelevant.map((r) => r.incident), ...base.slice(0, 5)].map((i) => [i.id, i])).values()]
        .map((i) => ({ id: i.id, title: i.title, url: i.url })),
      coverage: {
        snapshotDate: dataset.meta.snapshotDate,
        classifiedShare: base.length ? Math.round((classified / base.length) * 100) / 100 : null,
        scopeNote: provider?.scopeNote ?? null,
      },
      dataQualityNotes: notes,
    };
  }

  /** Side-by-side evidence profiles. Deliberately not ranked or scored. */
  function compare(subjects: readonly string[], ctx: ProfileOptions = {}) {
    return {
      profiles: subjects.map((s) => getEvidenceProfile(s, ctx)),
      caveats: [
        "Incident counts are not comparable failure rates: exposure, user base and media coverage differ.",
        "Zero recorded incidents is not evidence of safety.",
      ],
    };
  }

  return {
    meta: dataset.meta,
    incidents: incidents as readonly AiidIncident[],
    getById: (id: number) => byId.get(id),
    query,
    findRelevant,
    getEvidenceProfile,
    compare,
  };
}

export type IncidentIndex = ReturnType<typeof createIncidentIndex>;

/** Default index over the bundled snapshot. */
export const incidentIndex: IncidentIndex = createIncidentIndex(datasetJson as unknown as AiidDataset);

export { PROVIDERS, TOOLS };

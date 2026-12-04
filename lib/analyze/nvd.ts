/**
 * Known security vulnerabilities (CVEs) from the NIST National Vulnerability
 * Database, for the vendors' OWN software. Pure helpers; the cached fetch is
 * in nvd-fetch.ts.
 *
 * A plain keyword search ("chatgpt") mostly returns third-party plugins, so
 * each tool uses the vendor's CPE prefix (or an exact phrase when NVD has no
 * CPE for it) and the description must name the product. Checked 2026-12-04.
 */

export type NvdQuery =
  | { kind: "cpe"; match: string; mustMention: RegExp }
  | { kind: "keyword"; phrase: string; mustMention: RegExp };

export const NVD_QUERIES: Record<string, NvdQuery | undefined> = {
  chatgpt: { kind: "cpe", match: "cpe:2.3:a:openai", mustMention: /\b(chatgpt|openai)\b/i },
  "microsoft-copilot": { kind: "cpe", match: "cpe:2.3:a:microsoft:365_copilot", mustMention: /\bcopilot\b/i },
  // NVD has no CPE for Gemini; Google's own Gemini software is described as "in Google Gemini ...".
  gemini: { kind: "keyword", phrase: "Google Gemini", mustMention: /\bin Google Gemini\b/i },
  claude: { kind: "cpe", match: "cpe:2.3:a:anthropic", mustMention: /\b(claude|anthropic)\b/i },
  deepseek: { kind: "cpe", match: "cpe:2.3:a:deepseek", mustMention: /\bdeepseek\b/i },
  // Qwen: every NVD match is a third-party project that can run Qwen models, so no lookup.
  qwen: undefined,
};

export const NVD_API = "https://services.nvd.nist.gov/rest/json/cves/2.0";

export const nvdUrl = (q: NvdQuery) =>
  q.kind === "cpe"
    ? `${NVD_API}?virtualMatchString=${encodeURIComponent(q.match)}&resultsPerPage=200`
    : `${NVD_API}?keywordSearch=${encodeURIComponent(q.phrase)}&keywordExactMatch&resultsPerPage=200`;

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export type Cve = {
  id: string;
  published: string;
  severity: Severity | null;
  score: number | null;
  description: string;
  url: string;
};

type NvdCvss = { cvssData?: { baseSeverity?: string; baseScore?: number } };
type NvdItem = {
  cve: {
    id: string;
    published: string;
    vulnStatus?: string;
    descriptions?: { lang: string; value: string }[];
    metrics?: Record<string, NvdCvss[] | undefined>;
  };
};

const METRIC_KEYS = ["cvssMetricV40", "cvssMetricV31", "cvssMetricV30", "cvssMetricV2"];

function severityOf(item: NvdItem): Pick<Cve, "severity" | "score"> {
  for (const key of METRIC_KEYS) {
    const data = item.cve.metrics?.[key]?.[0]?.cvssData;
    if (data?.baseSeverity) {
      const severity = data.baseSeverity.toUpperCase() as Severity;
      return { severity, score: data.baseScore ?? null };
    }
  }
  return { severity: null, score: null };
}

/** Turns an NVD API response into the newest relevant CVEs (MEDIUM or worse). */
export function parseNvd(json: unknown, query: NvdQuery, limit = 3): Cve[] {
  const items = ((json as { vulnerabilities?: NvdItem[] })?.vulnerabilities ?? []).filter(
    (v) => v?.cve?.id && v.cve.vulnStatus !== "Rejected",
  );
  return items
    .map((item) => {
      const description = item.cve.descriptions?.find((d) => d.lang === "en")?.value ?? "";
      return {
        id: item.cve.id,
        published: item.cve.published.slice(0, 10),
        ...severityOf(item),
        description,
        url: `https://nvd.nist.gov/vuln/detail/${item.cve.id}`,
      };
    })
    .filter((c) => query.mustMention.test(c.description))
    .filter((c) => c.severity === null || c.severity !== "LOW")
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, limit);
}

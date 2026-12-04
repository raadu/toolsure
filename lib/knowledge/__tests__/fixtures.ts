import { normalizeIncidentRow, type RawIncidentRow } from "@/lib/knowledge/aiid-import";
import type { AiidIncident } from "@/lib/knowledge/incident-types";
import { createIncidentIndex } from "@/lib/knowledge/incidents";

export interface RowInput {
  id: number;
  date?: string;
  title?: string;
  description?: string;
  /** De-slugged comma lists, as in the AIID export ("Openai, Chatgpt Users"). */
  developer?: string;
  deployer?: string;
  implicated?: string;
  harmed?: string;
  reports?: number;
  sources?: string;
  riskDomain?: string;
  riskSubdomain?: string;
  technicalFailures?: string[];
  sectors?: string[];
}

/** Builds a raw export row (Date cells, "None", JSON-array cells). */
export const rawRow = (r: RowInput): RawIncidentRow => ({
  "Incident ID": r.id,
  date: new Date(`${r.date ?? "2026-06-01"}T00:00:00Z`),
  title: r.title ?? `Incident ${r.id}`,
  description: r.description ?? "",
  developer: r.developer ?? "None",
  deployer: r.deployer ?? "None",
  "Implicated Systems": r.implicated ?? "None",
  harmed: r.harmed ?? "General Public",
  report_count: r.reports ?? 1,
  "Data Sources": r.sources ?? (r.riskDomain ? "MIT | GMF" : "None"),
  "Risk Domain": r.riskDomain ?? "",
  "Risk Subdomain": r.riskSubdomain ?? "",
  "Technical Failure": JSON.stringify(r.technicalFailures ?? []),
  "Sector of Deployment": JSON.stringify(r.sectors ?? []),
});

/** Runs a fixture through the real normalization pipeline. */
export const incident = (r: RowInput): AiidIncident => {
  const normalized = normalizeIncidentRow(rawRow(r));
  if (!normalized) throw new Error(`fixture ${r.id} did not normalize`);
  return normalized;
};

export const PRIVACY = "Compromise of privacy by obtaining, leaking or correctly inferring sensitive information";
export const MISLEADING = "False or misleading information";

export const fixtureIndex = (incidents: AiidIncident[]) =>
  createIncidentIndex({
    meta: {
      source: "AIID",
      sourceUrl: "https://incidentdatabase.ai/",
      snapshotFile: "fixture.xlsx",
      snapshotDate: "2026-11-30",
      importedAt: "2026-12-01T00:00:00Z",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      attribution: "test",
      scope: "test",
      totalIncidentsInSnapshot: incidents.length,
      includedIncidents: incidents.length,
      limitations: [],
    },
    incidents,
  });

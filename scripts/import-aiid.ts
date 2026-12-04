/**
 * Imports an AI Incident Database (AIID) weekly Excel export into the compact
 * dataset ToolSure ships with: data/aiid-incidents.json.
 *
 * Usage:
 *   npm run import:aiid -- path/to/AIID_Excel_Export-YYYYMMDD.xlsx
 *   npm run import:aiid -- --download     # fetch the newest public export
 *
 * Exports are listed at https://incidentdatabase.ai/research/snapshots/
 * No database, account or AIID API is needed. See docs/INCIDENTS.md.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import { AIID_ATTRIBUTION } from "../lib/knowledge/aiid-catalog";
import {
  dedupeIncidents,
  isRelevantForToolSure,
  normalizeIncidentRow,
  summarizeImport,
  type RawIncidentRow,
} from "../lib/knowledge/aiid-import";
import type { AiidDataset, AiidIncident } from "../lib/knowledge/incident-types";

const ROOT = path.resolve(__dirname, "..");
const OUTPUT = path.join(ROOT, "data", "aiid-incidents.json");
const DOWNLOAD_DIR = path.join(ROOT, ".cache", "aiid");
const SNAPSHOTS_PAGE = "https://incidentdatabase.ai/research/snapshots/";

const LIMITATIONS = [
  "The AI Incident Database is not exhaustive. It contains incidents that were reported publicly and submitted to AIID.",
  "Incident counts are not comparable failure rates. Providers differ in user base, exposure, product range and media attention.",
  "Zero recorded incidents is not evidence that a provider or tool is safe.",
  "Many incidents are not yet classified (in this export, incidents after roughly #1509 have no MIT/GMF/CSET classification). Those appear with risk category 'unknown'.",
  "Provider-level incidents do not automatically apply to every product or subscription plan from that provider.",
  "Historical incidents show possible risks, not predictions of future outcomes.",
  "Provider and product matching uses an explicit alias list maintained by ToolSure (lib/knowledge/aiid-catalog.ts) and may miss or over-include some systems.",
];

async function downloadLatest(): Promise<string> {
  console.log(`Looking up the newest export on ${SNAPSHOTS_PAGE} ...`);
  const html = await (await fetch(SNAPSHOTS_PAGE)).text();
  const urls = [
    ...new Set(html.match(/https:\/\/[^"'\s]+\/AIID_Excel_Export-\d{8}\.xlsx/g) ?? []),
  ].sort();
  const latest = urls.at(-1);
  if (!latest) throw new Error("No AIID Excel export link found on the snapshots page.");
  const target = path.join(DOWNLOAD_DIR, path.basename(latest));
  await mkdir(DOWNLOAD_DIR, { recursive: true });
  console.log(`Downloading ${latest}`);
  const res = await fetch(latest);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  await writeFile(target, Buffer.from(await res.arrayBuffer()));
  return target;
}

/** Reads the Incidents sheet into header-keyed rows. */
async function readIncidentRows(file: string): Promise<RawIncidentRow[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file);
  const sheet = workbook.getWorksheet("Incidents");
  if (!sheet) throw new Error(`No "Incidents" sheet in ${file}`);

  // The export has banner rows above the header; find the header by content.
  let headerRow = 0;
  for (let r = 1; r <= Math.min(10, sheet.rowCount); r++) {
    if (String(sheet.getRow(r).getCell(1).value ?? "").trim() === "Incident ID") {
      headerRow = r;
      break;
    }
  }
  if (!headerRow) throw new Error('Could not find the "Incident ID" header row.');

  const headers = (sheet.getRow(headerRow).values as unknown[]).map((v) =>
    v === null || v === undefined ? "" : String(v).trim(),
  );
  for (const required of ["Incident ID", "date", "title", "description", "developer", "deployer"]) {
    if (!headers.includes(required)) throw new Error(`Missing expected column "${required}".`);
  }

  const rows: RawIncidentRow[] = [];
  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const values = sheet.getRow(r).values as unknown[];
    if (!values || values.every((v) => v === null || v === undefined || v === "")) continue;
    const row: RawIncidentRow = {};
    headers.forEach((header, index) => {
      if (header) row[header] = values[index] ?? null;
    });
    rows.push(row);
  }
  return rows;
}

const compactIncident = (i: AiidIncident): AiidIncident => ({
  ...i,
  // Harmed parties can list 30 entities; keep the first 8 to stay compact.
  harmedParties: i.harmedParties.slice(0, 8),
});

async function main() {
  const args = process.argv.slice(2);
  const file = args.includes("--download")
    ? await downloadLatest()
    : args.find((a) => !a.startsWith("--"));
  if (!file) {
    console.error("Usage: npm run import:aiid -- <AIID_Excel_Export-YYYYMMDD.xlsx> | --download");
    process.exit(1);
  }

  const snapshotDate = /(\d{4})(\d{2})(\d{2})/.exec(path.basename(file));
  if (!snapshotDate) {
    console.warn("Warning: could not read the snapshot date from the file name.");
  }

  console.log(`Reading ${file} ...`);
  const rows = await readIncidentRows(file);
  const normalized = rows.map(normalizeIncidentRow);
  const valid = normalized.filter((i): i is AiidIncident => i !== null);
  const { incidents: unique, duplicates } = dedupeIncidents(valid);
  const included = unique.filter((i) => isRelevantForToolSure(i)).map(compactIncident);

  const summary = summarizeImport({
    rowsRead: rows.length,
    invalidRows: normalized.length - valid.length,
    duplicateIds: duplicates,
    unique,
    included,
  });

  const dataset: AiidDataset = {
    meta: {
      source: AIID_ATTRIBUTION.source,
      sourceUrl: AIID_ATTRIBUTION.snapshotsUrl,
      snapshotFile: path.basename(file),
      snapshotDate: snapshotDate
        ? `${snapshotDate[1]}-${snapshotDate[2]}-${snapshotDate[3]}`
        : "unknown",
      importedAt: new Date().toISOString(),
      license: AIID_ATTRIBUTION.license,
      licenseUrl: AIID_ATTRIBUTION.licenseUrl,
      attribution: AIID_ATTRIBUTION.text,
      scope:
        "Incidents whose developer, deployer or implicated system matches a provider in ToolSure's catalog, plus generative-AI incidents since 2020 (used as similar-technology evidence). Report/article text is not included.",
      totalIncidentsInSnapshot: unique.length,
      includedIncidents: included.length,
      limitations: LIMITATIONS,
    },
    incidents: included,
  };

  // One incident per line keeps the file compact and diffs readable.
  const body = dataset.incidents.map((i) => `    ${JSON.stringify(i)}`).join(",\n");
  const json = `{\n  "meta": ${JSON.stringify(dataset.meta, null, 2).replace(/\n/g, "\n  ")},\n  "incidents": [\n${body}\n  ]\n}\n`;
  await mkdir(path.dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, json, "utf8");

  printSummary(summary, json.length);
}

function printSummary(s: ReturnType<typeof summarizeImport>, bytes: number) {
  console.log("\n=== AIID import summary ===");
  console.log(`Rows read:              ${s.rowsRead}`);
  console.log(`Invalid rows skipped:   ${s.invalidRows}`);
  console.log(`Duplicate IDs merged:   ${s.duplicateIds}`);
  console.log(`Unique incidents:       ${s.uniqueIncidents}`);
  console.log(`Included in dataset:    ${s.includedIncidents} (${s.providerIncidents} provider-linked, ${s.similarOnlyIncidents} similar-technology only)`);
  console.log(`Unclassified included:  ${s.unclassifiedIncluded} (risk category = unknown)`);
  console.log(`Output size:            ${(bytes / 1024).toFixed(0)} KB -> ${path.relative(ROOT, OUTPUT)}`);

  console.log("\nProvider coverage (union | developer | deployer | implicated | classified):");
  for (const p of s.providerCoverage) {
    console.log(
      `  ${p.name.padEnd(22)} ${String(p.total).padStart(4)} | ${String(p.developer).padStart(4)} | ${String(p.deployer).padStart(4)} | ${String(p.implicated).padStart(4)} | ${String(p.classified).padStart(4)}`,
    );
  }
  console.log("\nDirect product matches:");
  for (const t of s.toolCoverage) console.log(`  ${t.name.padEnd(42)} ${t.total}`);

  if (s.unmappedRiskValues.length) {
    console.log("\nWARNING: unmapped MIT risk values (update lib/knowledge/risk-mapping.ts):");
    s.unmappedRiskValues.forEach((v) => console.log(`  ${v}`));
  }
  console.log("\nMost frequent unmatched developer/deployer entities in generative-AI incidents");
  console.log("(add to lib/knowledge/aiid-catalog.ts if they belong to a catalog provider):");
  s.topUnmatchedEntities.forEach((e) => console.log(`  ${e.slug} (${e.count})`));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

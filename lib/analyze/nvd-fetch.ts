import "server-only";
import { cacheLife } from "next/cache";
import { type Cve, NVD_QUERIES, nvdUrl, parseNvd } from "./nvd";

/** The NVD answer for one tool, cached for a day. Throws on failure, so failures are not cached. */
async function cachedCves(toolId: string): Promise<Cve[]> {
  "use cache";
  cacheLife("days");
  const query = NVD_QUERIES[toolId];
  if (!query) return [];
  const key = process.env.NVD_API_KEY;
  const res = await fetch(nvdUrl(query), {
    headers: key ? { apiKey: key } : {},
    // NVD answers one key's parallel requests slowly; 8 s leaves room for six tools.
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`NVD ${res.status}`);
  return parseNvd(await res.json(), query);
}

export type CveLookup = { cves: Cve[]; ok: boolean };

/** Never throws: if NVD is slow or down, the report is made without CVEs and says so. */
export async function lookupCves(toolId: string): Promise<CveLookup> {
  try {
    return { cves: await cachedCves(toolId), ok: true };
  } catch (error) {
    console.warn(`NVD lookup failed for ${toolId}:`, error instanceof Error ? error.message : error);
    return { cves: [], ok: false };
  }
}

import { describe, expect, it } from "vitest";
import type { AiidIncident } from "@/lib/knowledge/incident-types";
import { MISLEADING, PRIVACY, fixtureIndex, incident } from "./fixtures";

const ids = (list: readonly { id: number }[]) => list.map((i) => i.id);
const rankedIds = (list: readonly { incident: AiidIncident }[]) => list.map((r) => r.incident.id);

describe("developer vs deployer", () => {
  const index = fixtureIndex([
    incident({ id: 101, developer: "Acme Corp", deployer: "Openai" }),
    incident({ id: 102, developer: "Openai", deployer: "Some Bank", date: "2026-05-01" }),
    incident({ id: 103, developer: "Acme Corp", implicated: "Gpt 4", date: "2026-04-01" }),
  ]);

  it("keeps roles separate on the incident", () => {
    const deployed = index.getById(101)!;
    expect(deployed.providers.developer).toEqual([]);
    expect(deployed.providers.deployer).toEqual(["openai"]);
    expect(index.getById(102)!.providers.developer).toEqual(["openai"]);
  });

  it("filters by role", () => {
    expect(ids(index.query({ provider: "OpenAI" }))).toEqual([101, 102, 103]);
    expect(ids(index.query({ provider: "openai", roles: ["deployer"] }))).toEqual([101]);
    expect(ids(index.query({ provider: "openai", roles: ["developer"] }))).toEqual([102]);
  });

  it("counts roles in the evidence profile", () => {
    const { counts } = index.getEvidenceProfile("openai");
    expect(counts).toMatchObject({ total: 3, asDeveloper: 1, asDeployer: 1, implicatedOnly: 1 });
  });

  it("preserves providerRoles on ranked results", () => {
    const roles = Object.fromEntries(
      index.findRelevant({ providerId: "openai" }).map((r) => [r.incident.id, r.providerRoles]),
    );
    expect(roles).toEqual({ 101: ["deployer"], 102: ["developer"], 103: ["implicated"] });
  });
});

describe("risk categories and unclassified incidents", () => {
  const index = fixtureIndex([
    incident({ id: 301, developer: "Openai", riskDomain: "Privacy & Security", riskSubdomain: PRIVACY }),
    incident({ id: 302, developer: "Openai", riskDomain: "Misinformation", riskSubdomain: MISLEADING }),
    incident({ id: 303, developer: "Openai" }),
    incident({ id: 304, developer: "Openai", date: "2026-02-01" }),
  ]);

  it("filters by category, with 'unknown' for unclassified", () => {
    expect(ids(index.query({ riskCategories: ["privacy"] }))).toEqual([301]);
    expect(ids(index.query({ riskCategories: ["misinformation", "privacy"] }))).toEqual([301, 302]);
    expect(ids(index.query({ riskCategories: ["unknown"] }))).toEqual([303, 304]);
  });

  it("reports unknown risk and many-unclassified in the profile", () => {
    const profile = index.getEvidenceProfile("openai");
    expect(profile.riskDistribution).toContainEqual({ category: "unknown", count: 2 });
    expect(profile.counts.unclassified).toBe(2);
    expect(profile.dataQualityNotes).toContain("many-unclassified");
  });
});

describe("relevance ranking", () => {
  it("ranks product > provider > similar", () => {
    const index = fixtureIndex([
      incident({ id: 203, developer: "Acme Bot Inc", title: "Acme chatbot misled users" }),
      incident({ id: 202, developer: "Openai" }),
      incident({ id: 201, developer: "Acme Corp", implicated: "Chatgpt" }),
    ]);
    const ranked = index.findRelevant({ toolId: "chatgpt" });
    expect(ranked.map((r) => r.matchLevel)).toEqual(["product", "provider", "similar"]);
    expect(rankedIds(ranked)).toEqual([201, 202, 203]);
  });

  it("lifts incidents in the usage focus category above same-level ones", () => {
    const index = fixtureIndex([
      incident({ id: 301, developer: "Openai", date: "2026-05-01", riskDomain: "Privacy & Security", riskSubdomain: PRIVACY }),
      incident({ id: 302, developer: "Openai", date: "2026-06-01", riskDomain: "Misinformation", riskSubdomain: MISLEADING }),
    ]);
    expect(rankedIds(index.findRelevant({ toolId: "chatgpt" }))).toEqual([302, 301]);
    const focused = index.findRelevant({ toolId: "chatgpt", usage: "customer personal data" });
    expect(rankedIds(focused)).toEqual([301, 302]);
    expect(focused[0].reasons).toContainEqual({ type: "risk-category", categories: ["privacy"] });
  });

  it("caps similar-technology results at floor(limit/3), min 1", () => {
    const index = fixtureIndex([
      incident({ id: 401, implicated: "Chatgpt" }),
      ...[402, 403, 404, 405].map((id) => incident({ id, developer: "Acme Bot Inc", title: `Chatbot failure ${id}` })),
    ]);
    const similarCount = (limit: number) =>
      index.findRelevant({ toolId: "chatgpt", limit }).filter((r) => r.matchLevel === "similar").length;
    expect(similarCount(6)).toBe(2);
    expect(similarCount(2)).toBe(1);
    expect(index.findRelevant({ toolId: "chatgpt", includeSimilar: false })).toHaveLength(1);
  });

  it("is deterministic and breaks ties by newer date first", () => {
    const a = incident({ id: 501, developer: "Openai", date: "2026-03-01" });
    const b = incident({ id: 502, developer: "Openai", date: "2026-04-01" });
    const first = fixtureIndex([a, b]).findRelevant({ providerId: "openai" });
    const second = fixtureIndex([b, a]).findRelevant({ providerId: "openai" });
    expect(first[0].score).toBe(first[1].score);
    expect(rankedIds(first)).toEqual([502, 501]);
    expect(rankedIds(second)).toEqual(rankedIds(first));
  });
});

describe("unknown subjects and empty results", () => {
  const index = fixtureIndex([incident({ id: 601, developer: "Openai" })]);

  it("returns empty results instead of guessing", () => {
    expect(index.findRelevant({ toolId: "nonexistent" })).toEqual([]);
    expect(index.query({ provider: "nope" })).toEqual([]);
    const profile = index.getEvidenceProfile("nope");
    expect(profile.counts.total).toBe(0);
    expect(profile.dataQualityNotes).toEqual(expect.arrayContaining(["unknown-subject", "no-recorded-incidents"]));
  });

  it("compare returns unranked profiles with caveats", () => {
    const { profiles, caveats } = index.compare(["openai", "anthropic"]);
    expect(profiles.map((p) => p.counts.total)).toEqual([1, 0]);
    expect(caveats.join(" ")).toMatch(/not evidence of safety/);
  });
});

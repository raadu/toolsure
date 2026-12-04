import { describe, expect, it } from "vitest";
import { PROVIDERS, TOOLS, matchesAlias, resolveProviderId } from "@/lib/knowledge/aiid-catalog";
import { dedupeIncidents, parseEntityList } from "@/lib/knowledge/aiid-import";
import { mapRiskCategories } from "@/lib/knowledge/risk-mapping";
import { MISLEADING, PRIVACY, incident } from "./fixtures";

const providersFor = (developer: string) => incident({ id: 1, developer }).providers.developer;

describe("provider alias normalization", () => {
  it("maps de-slugged export names to providers", () => {
    expect(providersFor("Openai, Gpt 4O")).toEqual(["openai"]);
    expect(providersFor("Google Deepmind")).toEqual(["google"]);
    expect(providersFor("Perplexity.Ai")).toEqual(["perplexity"]);
    expect(resolveProviderId("Open AI")).toBe("openai");
  });

  it("rejects look-alike slugs and role groups", () => {
    const falsePositives = [
      "stabbing-suspect",
      "shotspotter",
      "washington-state's-lottery",
      "gpt-j",
      "chatgpt-users",
      "claude-code-users",
      "dall-e-mini",
      "canvas",
      "google-photos-users",
    ];
    const allRules = [...PROVIDERS, ...TOOLS].map((d) => d.aliases);
    const hits = falsePositives.filter((slug) => allRules.some((rules) => matchesAlias(slug, rules)));
    expect(hits).toEqual([]);
    // Same through the row pipeline: a harmed/role group never becomes a provider.
    expect(providersFor("Stabbing Suspect, Shotspotter, Chatgpt Users")).toEqual([]);
  });

  it("parses entity cells and drops 'None'", () => {
    expect(parseEntityList("Openai, Chatgpt Users")).toEqual(["openai", "chatgpt-users"]);
    expect(parseEntityList("None")).toEqual([]);
  });
});

describe("product matching", () => {
  it("matches products from implicated systems", () => {
    expect(incident({ id: 1, implicated: "Chatgpt" }).products).toEqual(["chatgpt"]);
    expect(incident({ id: 2, implicated: "Claude Opus 4.6" }).products).toEqual(["claude"]);
    expect(incident({ id: 3, implicated: "Gemini 2.5 Pro" }).products).toEqual(["google-gemini"]);
  });

  it("does not treat a provider-only incident as a ChatGPT match", () => {
    const i = incident({ id: 4, developer: "Openai", implicated: "Sora" });
    expect(i.providers.developer).toEqual(["openai"]);
    expect(i.products).not.toContain("chatgpt");
    // "sora" is an explicit alias of the dall-e tool (OpenAI image/video tools).
    expect(i.products).toEqual(["dall-e"]);
  });

  it("links DALL·E slugs to OpenAI but not DALL-E Mini", () => {
    const dalle = incident({ id: 5, implicated: "Dall E 3" });
    expect(dalle.products).toEqual(["dall-e"]);
    expect(dalle.providers.implicated).toEqual(["openai"]);
    const mini = incident({ id: 6, developer: "Dall E Mini" });
    expect(mini.providers.developer).toEqual([]);
    expect(mini.products).toEqual([]);
  });
});

describe("dedupeIncidents", () => {
  it("keeps the classified record regardless of order", () => {
    const bare = incident({ id: 7, reports: 3 });
    const classified = incident({ id: 7, reports: 1, riskDomain: "Misinformation", riskSubdomain: MISLEADING });
    for (const order of [[bare, classified], [classified, bare]]) {
      const { incidents, duplicates } = dedupeIncidents(order);
      expect(incidents).toHaveLength(1);
      expect(incidents[0].classification.riskDomain).toBe("Misinformation");
      expect(duplicates).toBe(1);
    }
  });
});

describe("missing classifications", () => {
  it("normalizes placeholders to null / []", () => {
    const i = incident({ id: 9 });
    expect(i.classification.sources).toEqual([]);
    expect(i.classification.riskDomain).toBeNull();
    expect(i.classification.riskSubdomain).toBeNull();
    expect(i.classification.technicalFailures).toEqual([]);
    expect(i.riskCategories).toEqual([]);
  });

  it("parses classified rows", () => {
    const i = incident({ id: 10, riskDomain: "Privacy & Security", riskSubdomain: PRIVACY });
    expect(i.classification.sources).toEqual(["MIT", "GMF"]);
    expect(i.riskCategories).toEqual(["privacy"]);
  });
});

describe("mapRiskCategories", () => {
  it("maps exact MIT subdomains, falls back to domain, and ignores unknown strings", () => {
    expect(mapRiskCategories({ riskDomain: "Misinformation", riskSubdomain: MISLEADING })).toEqual([
      "reliability",
      "misinformation",
    ]);
    expect(mapRiskCategories({ riskDomain: null, riskSubdomain: "Fraud, scams, and targeted manipulation" })).toEqual([
      "malicious-use",
    ]);
    expect(mapRiskCategories({ riskDomain: "Privacy & Security", riskSubdomain: null })).toEqual([
      "privacy",
      "security",
    ]);
    expect(mapRiskCategories({ riskDomain: "Something new", riskSubdomain: "Not a subdomain" })).toEqual([]);
  });
});

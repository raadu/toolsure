/**
 * Demonstrates the incident module on the bundled AIID snapshot (offline).
 *
 *   npm run demo:incidents
 *   npm run demo:incidents -- chatgpt "summarize customer support emails"
 */
import { buildIncidentContext, verifyAssessmentCitations } from "../lib/knowledge/incident-context";
import { incidentIndex, type EvidenceProfile } from "../lib/knowledge/incidents";

const [toolArg, usageArg] = process.argv.slice(2);

function printProfile(p: EvidenceProfile) {
  const c = p.counts;
  console.log(`\n### ${p.subject.name}${p.subject.type === "tool" ? ` (provider: ${p.subject.providerName})` : ""}`);
  console.log(
    `  incidents: ${c.total} (product: ${c.productMatches}, developer: ${c.asDeveloper}, deployer: ${c.asDeployer}, implicated only: ${c.implicatedOnly}, last 24 months: ${c.recent})`,
  );
  console.log(`  classified: ${c.classified}, unclassified: ${c.unclassified}`);
  console.log(`  risk distribution: ${p.riskDistribution.map((r) => `${r.category} ${r.count}`).join(", ") || "-"}`);
  console.log(`  top failure types: ${p.topFailureTypes.map((f) => `${f.subdomain} (${f.count})`).join("; ") || "-"}`);
  if (p.dataQualityNotes.length) console.log(`  data notes: ${p.dataQualityNotes.join(", ")}`);
  if (p.coverage.scopeNote) console.log(`  scope: ${p.coverage.scopeNote}`);
  for (const r of p.mostRelevant.slice(0, 3)) {
    console.log(`  - #${r.incident.id} ${r.incident.date} [${r.matchLevel}; ${r.providerRoles.join("+") || "-"}] ${r.incident.title}`);
  }
}

console.log(`AIID snapshot ${incidentIndex.meta.snapshotDate}: ${incidentIndex.incidents.length} incidents loaded offline.`);
console.log(incidentIndex.meta.attribution);

if (toolArg) {
  const ranked = incidentIndex.findRelevant({ toolId: toolArg, usage: usageArg, limit: 8 });
  console.log(`\nMost relevant incidents for "${toolArg}" / usage "${usageArg ?? ""}":`);
  for (const r of ranked) {
    console.log(`  ${String(r.score).padStart(3)}  #${r.incident.id} ${r.incident.date} [${r.matchLevel}] ${r.incident.riskCategories.join("/") || "unknown"} | ${r.incident.title}`);
    console.log(`       why: ${r.reasons.map((x) => x.type + ("roles" in x ? `:${x.roles.join("+")}` : "categories" in x ? `:${x.categories.join("+")}` : "terms" in x ? `:${x.terms.join("+")}` : "")).join(", ")}`);
  }
  process.exit(0);
}

console.log("\n=== Provider comparison (counts are NOT comparable failure rates) ===");
const comparison = incidentIndex.compare(["openai", "google", "anthropic", "microsoft", "deepseek", "mistral"]);
comparison.profiles.forEach(printProfile);
comparison.caveats.forEach((c) => console.log(`! ${c}`));

console.log("\n=== Tool profiles with a usage context ===");
["chatgpt", "claude", "google-gemini", "notion-ai"].forEach((t) =>
  printProfile(incidentIndex.getEvidenceProfile(t, { subjectType: "tool", usage: "Summarize customer emails containing personal data" })),
);

console.log("\n=== Assessment prompt context (what the LLM receives) ===");
const context = buildIncidentContext({
  tools: [
    { tool: "ChatGPT", plan: "Free", usage: "Draft replies to customer emails with personal data" },
    { tool: "deepseek", usage: "Write and review source code" },
    { tool: "claude", usage: "Autonomous coding agent with repository access" },
    { tool: "Some Unknown Tool" },
  ],
});
console.log(context.block);
console.log(`\n~${context.estimatedTokens} tokens, allowed IDs: ${[...context.allowedIds].join(", ")}`);
console.log(`unknown tools: ${context.unknownTools.join(", ") || "-"}`);

const fakeLlmOutput = {
  tools: [{ name: "ChatGPT", risks: [{ title: "x", incidentIds: [[...context.allowedIds][0], "AIID-999999", "made-up"] }] }],
};
const verified = verifyAssessmentCitations(fakeLlmOutput, context.allowedIds);
console.log(`\nCitation check: kept ${JSON.stringify(verified.assessment.tools[0].risks[0].incidentIds)}, rejected ${JSON.stringify(verified.rejected)}`);

/**
 * Shows which EU rules the AI report is grounded in for a set of tools (offline).
 *
 *   npm run demo:regulations
 *   npm run demo:regulations -- sv deepseek,qwen "Sålla CV:n vid rekrytering"
 */
import { AI_TOOLS } from "../data/tools";
import { buildRegulationContext, type Lang } from "../lib/knowledge/regulations";

const [langArg, toolsArg, usage] = process.argv.slice(2);
const lang: Lang = langArg === "sv" ? "sv" : "en";
const tools = (toolsArg ? toolsArg.split(",") : AI_TOOLS.map((t) => t.id)).map((tool) => ({ tool, usage }));

const context = buildRegulationContext({ tools, lang });
console.log(`Tools: ${tools.map((t) => t.tool).join(", ")}${usage ? ` | usage: "${usage}"` : ""}\n`);
for (const r of context.selected) console.log(`  ${r.id.padEnd(16)} because ${context.reasons[r.id].join(", ")}`);
console.log(`\n=== Prompt block (${context.block.length} chars, ~${context.estimatedTokens} tokens) ===\n`);
console.log(context.block);

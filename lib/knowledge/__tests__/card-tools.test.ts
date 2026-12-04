import { describe, expect, it } from "vitest";
import { AI_TOOLS } from "@/data/tools";
import { getTool, resolveToolId } from "../aiid-catalog";
import { buildIncidentContext } from "../incident-context";

/** The tools shown as cards in the free trial must all be known to the incident module. */
describe("free-trial tool cards", () => {
  const expected: Record<string, string> = {
    chatgpt: "chatgpt",
    "microsoft-copilot": "microsoft-365-copilot",
    gemini: "google-gemini",
    claude: "claude",
    deepseek: "deepseek",
    qwen: "qwen",
  };

  it.each(AI_TOOLS.map((t) => [t.id, t] as const))("%s resolves to a catalog tool", (id, tool) => {
    expect(resolveToolId(id)).toBe(expected[id]);
    expect(resolveToolId(tool.name)).toBe(expected[id]);
    expect(getTool(expected[id])).toBeDefined();
  });

  it("gets incident evidence for every card", () => {
    const context = buildIncidentContext({ tools: AI_TOOLS.map((t) => ({ tool: t.id })) });
    expect(context.unknownTools).toEqual([]);
    for (const t of AI_TOOLS) {
      expect(context.byTool[t.id]?.length ?? 0, t.name).toBeGreaterThan(0);
    }
  });
});

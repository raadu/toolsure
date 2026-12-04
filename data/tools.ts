/**
 * AI tools the visitor can pick in the free trial. Kept short on purpose for
 * the first demo; facts for the risk analysis are added in a later step.
 */
export type AiTool = {
  id: string;
  name: string;
  vendor: string;
  /** ISO 3166 code of the vendor's home country. */
  country: "US" | "CN";
  /** Path under /public. Icons: LobeHub Icons (MIT), see public/tools/LICENSE.txt. */
  icon: string;
};

export const AI_TOOLS: AiTool[] = [
  { id: "chatgpt", name: "ChatGPT", vendor: "OpenAI", country: "US", icon: "/tools/chatgpt.svg" },
  {
    id: "microsoft-copilot",
    name: "Microsoft Copilot",
    vendor: "Microsoft",
    country: "US",
    icon: "/tools/microsoft-copilot.svg",
  },
  { id: "gemini", name: "Google Gemini", vendor: "Google", country: "US", icon: "/tools/gemini.svg" },
  { id: "claude", name: "Claude", vendor: "Anthropic", country: "US", icon: "/tools/claude.svg" },
  { id: "deepseek", name: "DeepSeek", vendor: "DeepSeek", country: "CN", icon: "/tools/deepseek.svg" },
  { id: "qwen", name: "Qwen", vendor: "Alibaba Cloud", country: "CN", icon: "/tools/qwen.svg" },
];

export const toolById = (id: string) => AI_TOOLS.find((t) => t.id === id);

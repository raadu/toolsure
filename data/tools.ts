/**
 * AI tools the visitor can pick in the free trial.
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

/**
 * Three tools for the demo, picked for the most recorded incidents and risks:
 * ChatGPT (most AIID incidents), Google Gemini (second most) and DeepSeek
 * (vendor in China). Three also fits Groq's free token limit in one analysis.
 * Microsoft Copilot, Claude and Qwen are still known to the knowledge base and
 * have icons in public/tools/: add them back here to show them again.
 */
export const AI_TOOLS: AiTool[] = [
  { id: "chatgpt", name: "ChatGPT", vendor: "OpenAI", country: "US", icon: "/tools/chatgpt.svg" },
  { id: "gemini", name: "Google Gemini", vendor: "Google", country: "US", icon: "/tools/gemini.svg" },
  { id: "deepseek", name: "DeepSeek", vendor: "DeepSeek", country: "CN", icon: "/tools/deepseek.svg" },
];

export const toolById = (id: string) => AI_TOOLS.find((t) => t.id === id);

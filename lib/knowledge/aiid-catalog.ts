import type { TechnologyKind } from "./incident-types";

/**
 * Explicit alias mapping from AIID entity IDs to ToolSure providers and tools.
 *
 * AIID records developers, deployers and implicated systems as entity slugs
 * (e.g. "openai", "chatgpt", "gpt-4o"). The Excel export de-slugs them into
 * title case ("Openai", "Gpt 4O"); `toEntitySlug` reverses that losslessly.
 *
 * Matching is EXACT on slugs (plus a few anchored prefixes) on purpose:
 * substring matching produces false positives such as "bing" in
 * "stabbing-suspect" or "otter" in "shotspotter".
 *
 * Tool IDs follow the initial catalog list in docs/PLAN.md §4 so the future
 * `data/tools.json` can reuse them. Edit this file to add aliases, then re-run
 * `npm run import:aiid`.
 */

export const AIID_ATTRIBUTION = {
  source: "AI Incident Database (AIID), Responsible AI Collaborative",
  sourceUrl: "https://incidentdatabase.ai/",
  snapshotsUrl: "https://incidentdatabase.ai/research/snapshots/",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  termsUrl: "https://incidentdatabase.ai/terms-of-use/",
  citation:
    "McGregor, S. (2021) Preventing Repeated Real World AI Failures by Cataloging Incidents: The AI Incident Database. In Proceedings of the Thirty-Third Annual Conference on Innovative Applications of Artificial Intelligence (IAAI-21).",
  text:
    "Incident data from the AI Incident Database (incidentdatabase.ai) by the Responsible AI Collaborative, licensed CC BY-SA 4.0. ToolSure normalized provider names and mapped classifications to its own risk categories. News report content is not included.",
} as const;

export const citeUrl = (incidentId: number) =>
  `https://incidentdatabase.ai/cite/${incidentId}/`;

/** "Gpt 4O" -> "gpt-4o", "Microsoft'S" -> "microsoft's". */
export const toEntitySlug = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, "-");

/**
 * An alias rule. Plain strings match a slug exactly. `{ prefix }` matches
 * slugs that start with `prefix` (e.g. "claude-opus-4.6"), except those that
 * end in a generic-group suffix (see GENERIC_SUFFIXES).
 */
export type AliasRule = string | { prefix: string };

/** Slug endings that describe people/groups, not the provider or product. */
const GENERIC_SUFFIXES = [
  "-users",
  "-user",
  "-operators",
  "-customers",
  "-employees",
  "-staff",
  "-researchers",
  "-developers",
  "-subscribers",
  "-creators",
  "(facebook-page)",
  "(facebook-profile)",
  "-channel",
];

/** Slugs that look like a provider alias but are not (verified in data). */
const DENYLIST = new Set([
  "gpt-j", // EleutherAI
  "evil-gpt",
  "fraudgpt",
  "gptzero",
  "dall-e-mini", // Boris Dayma et al., not OpenAI
  "scammers-impersonating-google-employees",
  "scammers-impersonating-google-staff",
  "zero-day-exploits-on-android",
  "github-repository-for-amazon-q-aws-toolkit",
  "llama.cpp", // third-party runtime, not Meta
]);

export const matchesAlias = (slug: string, rules: readonly AliasRule[]) => {
  if (DENYLIST.has(slug)) return false;
  return rules.some((rule) => {
    if (typeof rule === "string") return slug === rule;
    return (
      slug.startsWith(rule.prefix) &&
      !GENERIC_SUFFIXES.some((suffix) => slug.endsWith(suffix))
    );
  });
};

export interface ProviderDefinition {
  id: string;
  name: string;
  /** Matches the provider itself or any of its systems. */
  aliases: readonly AliasRule[];
  /** Notes shown in evidence profiles about how matching was scoped. */
  scopeNote?: string;
}

export interface ToolDefinition {
  /** ToolSure tool ID (matches docs/PLAN.md §4). */
  id: string;
  name: string;
  providerId: string;
  /** Slugs that name this specific product. */
  aliases: readonly AliasRule[];
  /** Technology kinds this tool uses (enables "similar" matches). */
  technologies: readonly TechnologyKind[];
}

export const PROVIDERS: readonly ProviderDefinition[] = [
  {
    id: "openai",
    name: "OpenAI",
    aliases: [
      "openai",
      { prefix: "openai-" },
      { prefix: "chatgpt" },
      { prefix: "gpt-" },
      "sora",
      "whisper",
      "dall-e",
      { prefix: "dall-e-" }, // "dall-e-mini" is denylisted
      "unidentified-pre-release-openai-model",
      "microsoft-azure-openai-service",
    ],
  },
  {
    id: "microsoft",
    name: "Microsoft",
    aliases: [
      "microsoft",
      { prefix: "microsoft-" },
      "microsoft's-ai-research-division",
      "copilot",
      "bing",
      { prefix: "azure-" },
      "linkedin",
      "linkedin-search-system",
      "nuance-communications",
    ],
    scopeNote:
      "Includes Bing, Azure, LinkedIn and Nuance. GitHub is tracked separately.",
  },
  {
    id: "github",
    name: "GitHub (Microsoft)",
    aliases: ["github", "github-repositories", "github-actions", "github-copilot"],
  },
  {
    id: "google",
    name: "Google",
    aliases: [
      "google",
      { prefix: "google-" },
      "google's-g.co-subdomain",
      { prefix: "gemini" },
      "gemma-ai",
      "android",
      "android-earthquake-alerts-system",
      "veo",
      "veo-3",
      "imagen",
      "notebooklm",
      "nest-labs",
    ],
    scopeNote:
      "YouTube and Waymo are separate AIID entities and are not counted under Google.",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    aliases: [
      "anthropic",
      { prefix: "anthropic-" },
      "internal-anthropic-research-test-models",
      "claude",
      { prefix: "claude-" },
      "early-checkpoint-of-claude-opus-4.6",
    ],
  },
  {
    id: "mistral",
    name: "Mistral AI",
    aliases: ["mistral", "mistral-ai", "mistral-le-chat", "mistral-hosted-models"],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    aliases: ["deepseek", { prefix: "deepseek-" }],
  },
  {
    id: "alibaba",
    name: "Alibaba Cloud",
    aliases: ["alibaba", "alibaba-cloud", "alibaba-group", "qwen", { prefix: "qwen" }, "tongyi-qianwen"],
    scopeNote: "Includes Qwen (Tongyi Qianwen). Other Alibaba services, such as Amap, are not counted.",
  },
  {
    id: "perplexity",
    name: "Perplexity",
    aliases: ["perplexity", "perplexity.ai", { prefix: "perplexity-" }],
  },
  {
    id: "meta",
    name: "Meta",
    aliases: [
      "meta",
      "meta-platforms",
      { prefix: "meta-" },
      "llama",
      { prefix: "llama-" },
      "codellama",
      "facebook",
      { prefix: "facebook-" },
      "instagram",
      { prefix: "instagram-" },
      "whatsapp",
      "whatsapp-chatbots",
      "threads",
    ],
    scopeNote:
      "Includes Facebook, Instagram and WhatsApp, so most Meta incidents concern social media rather than Meta AI.",
  },
  {
    id: "anysphere",
    name: "Anysphere (Cursor)",
    aliases: ["anysphere", "cursor", { prefix: "cursor-" }],
  },
  {
    id: "grammarly",
    name: "Grammarly",
    aliases: ["grammarly", { prefix: "grammarly-" }],
  },
  { id: "notion", name: "Notion Labs", aliases: ["notion", "notion-ai", "notion-labs"] },
  { id: "otter", name: "Otter.ai", aliases: ["otter.ai", "otter-notetaker"] },
  {
    id: "fireflies",
    name: "Fireflies.ai",
    aliases: ["fireflies.ai", "fireflies.ai-meeting-assistant"],
  },
  { id: "zoom", name: "Zoom", aliases: ["zoom", "zoom-ai-companion", "zoom-video-communications"] },
  { id: "midjourney", name: "Midjourney", aliases: ["midjourney"] },
  { id: "canva", name: "Canva", aliases: ["canva", "canva-ai", "canva-magic-studio"] },
  { id: "jasper", name: "Jasper AI", aliases: ["jasper-ai", "jasper.ai"] },
  {
    id: "xai",
    name: "xAI",
    aliases: ["xai", { prefix: "xai-" }, "grok", { prefix: "grok-" }],
  },
] as const;

export const TOOLS: readonly ToolDefinition[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    providerId: "openai",
    aliases: [
      { prefix: "chatgpt" },
      { prefix: "gpt-" },
      "openai-large-language-models",
      "openai-models",
      "openai-o4-mini",
    ],
    technologies: ["llm", "agent", "image"],
  },
  {
    id: "dall-e",
    name: "DALL·E / OpenAI image & video tools",
    providerId: "openai",
    aliases: ["openai-image-generation-tools", "chatgpt-image-generation-tools", "dall-e", "dall-e-2", "dall-e-3", "sora"],
    technologies: ["image"],
  },
  {
    id: "microsoft-365-copilot",
    name: "Microsoft 365 Copilot",
    providerId: "microsoft",
    aliases: [
      "microsoft-copilot",
      "microsoft-365-copilot",
      "microsoft-bing-chat",
      "copilot",
      "microsoft-designer",
    ],
    technologies: ["llm", "agent"],
  },
  {
    id: "github-copilot",
    name: "GitHub Copilot",
    providerId: "github",
    aliases: ["github-copilot"],
    technologies: ["llm", "agent"],
  },
  {
    id: "google-gemini",
    name: "Google Gemini",
    providerId: "google",
    aliases: [
      { prefix: "gemini" },
      "google-gemini",
      { prefix: "google-gemini-" },
      "google-bard",
      "google-ai-overviews",
      "google-search-ai-overview",
      "google-search-ai-mode",
      "google-ai-mode",
      "notebooklm",
    ],
    technologies: ["llm", "agent", "image"],
  },
  {
    id: "claude",
    name: "Claude",
    providerId: "anthropic",
    aliases: [
      "claude",
      { prefix: "claude-" },
      "anthropic-claude",
      { prefix: "anthropic-claude" },
      "anthropic-large-language-models",
      "early-checkpoint-of-claude-opus-4.6",
    ],
    technologies: ["llm", "agent"],
  },
  {
    id: "mistral-le-chat",
    name: "Mistral Le Chat",
    providerId: "mistral",
    aliases: ["mistral-le-chat", "mistral-hosted-models"],
    technologies: ["llm"],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    providerId: "deepseek",
    aliases: ["deepseek", { prefix: "deepseek-" }],
    technologies: ["llm"],
  },
  {
    id: "qwen",
    name: "Qwen",
    providerId: "alibaba",
    // "qwen2.5-coder-32b-instruct" and similar model slugs. "qwen-users" is skipped by GENERIC_SUFFIXES.
    aliases: ["qwen", { prefix: "qwen" }, "tongyi-qianwen", "qwen-chat"],
    technologies: ["llm"],
  },
  {
    id: "perplexity",
    name: "Perplexity",
    providerId: "perplexity",
    aliases: ["perplexity", "perplexity.ai", { prefix: "perplexity-" }],
    technologies: ["llm"],
  },
  {
    id: "cursor",
    name: "Cursor",
    providerId: "anysphere",
    aliases: ["cursor", { prefix: "cursor-" }],
    technologies: ["llm", "agent"],
  },
  {
    id: "grammarly",
    name: "Grammarly",
    providerId: "grammarly",
    aliases: ["grammarly", { prefix: "grammarly-" }],
    technologies: ["llm"],
  },
  {
    id: "notion-ai",
    name: "Notion AI",
    providerId: "notion",
    aliases: ["notion-ai"],
    technologies: ["llm"],
  },
  {
    id: "otter-ai",
    name: "Otter.ai",
    providerId: "otter",
    aliases: ["otter.ai", "otter-notetaker"],
    technologies: ["transcription", "llm"],
  },
  {
    id: "fireflies-ai",
    name: "Fireflies.ai",
    providerId: "fireflies",
    aliases: ["fireflies.ai", "fireflies.ai-meeting-assistant"],
    technologies: ["transcription", "llm"],
  },
  {
    id: "zoom-ai-companion",
    name: "Zoom AI Companion",
    providerId: "zoom",
    aliases: ["zoom-ai-companion"],
    technologies: ["transcription", "llm"],
  },
  {
    id: "midjourney",
    name: "Midjourney",
    providerId: "midjourney",
    aliases: ["midjourney"],
    technologies: ["image"],
  },
  {
    id: "canva-ai",
    name: "Canva AI",
    providerId: "canva",
    aliases: ["canva-ai", "canva-magic-studio"],
    technologies: ["image", "llm"],
  },
  {
    id: "jasper",
    name: "Jasper",
    providerId: "jasper",
    aliases: ["jasper-ai", "jasper.ai"],
    technologies: ["llm"],
  },
  {
    id: "meta-ai",
    name: "Meta AI",
    providerId: "meta",
    aliases: [
      "meta-ai",
      { prefix: "meta-ai-" },
      "meta-muse",
      "llama",
      { prefix: "llama-" },
      "codellama",
      "whatsapp-chatbots",
    ],
    technologies: ["llm", "image"],
  },
  {
    id: "self-hosted-open-models",
    name: "Self-hosted open models (Llama/Mistral)",
    providerId: "meta",
    aliases: ["llama", { prefix: "llama-" }, "codellama", "gpt-oss-20b", "gpt-oss-120b", "gemma-ai"],
    technologies: ["llm"],
  },
] as const;

const providerById = new Map(PROVIDERS.map((p) => [p.id, p]));
const toolById = new Map(TOOLS.map((t) => [t.id, t]));

export const getProvider = (id: string) => providerById.get(id);
export const getTool = (id: string) => toolById.get(id);

/** Normalizes a provider name/alias typed by a user ("Open AI", "openai"). */
export const resolveProviderId = (input: string): string | undefined => {
  const key = input.trim().toLowerCase().replace(/[\s._-]+/g, "");
  if (!key) return undefined;
  for (const p of PROVIDERS) {
    if (p.id.replace(/-/g, "") === key) return p.id;
    if (p.name.toLowerCase().replace(/[\s._-]+/g, "") === key) return p.id;
  }
  const slug = toEntitySlug(input);
  return PROVIDERS.find((p) => matchesAlias(slug, p.aliases))?.id;
};

/** Resolves a tool ID, tool name, or product slug ("ChatGPT", "gpt-4o"). */
export const resolveToolId = (input: string): string | undefined => {
  const key = input.trim().toLowerCase();
  if (!key) return undefined;
  if (toolById.has(key)) return key;
  const byName = TOOLS.find((t) => t.name.toLowerCase() === key);
  if (byName) return byName.id;
  const slug = toEntitySlug(input);
  return TOOLS.find((t) => matchesAlias(slug, t.aliases))?.id;
};

/**
 * Patterns that identify technology kinds, used for "similar technology"
 * matches. Slug patterns run on developer/deployer/implicated-system slugs;
 * text patterns on title + description. Deepfake/voice-cloning *creators*
 * are deliberately not matched: those are misuse by third parties, not a
 * company using an AI tool.
 */
export const TECHNOLOGY_PATTERNS: Record<
  TechnologyKind,
  { slug: readonly RegExp[]; text: RegExp }
> = {
  llm: {
    slug: [/(^|-)large-language-model/, /(^|-)llms?($|-)/, /(^|-)chatbots?($|-)/, /(^|-)ai-assistants?($|-)/, /(^|-)ai-coding/],
    text: /\b(chatgpt|chatbots?|large language models?|llms?|ai assistants?|ai coding assistants?|copilot|gemini|claude)\b/i,
  },
  agent: {
    slug: [/(^|-)ai-agents?($|-)/, /(^|-)agentic-/, /(^|-)ai-agent-system/],
    text: /\b(ai agents?|agentic|autonomous agents?)\b/i,
  },
  image: {
    slug: [/(^|-)image-generat/, /(^|-)text-to-image/, /(^|-)video-generat/],
    text: /\b(text-to-image|image generators?|ai image generat\w*)\b/i,
  },
  voice: {
    slug: [/(^|-)voice-assistant/, /(^|-)text-to-speech/],
    text: /\b(voice assistants?|text-to-speech)\b/i,
  },
  transcription: {
    slug: [/(^|-)transcription/, /(^|-)notetaker/, /(^|-)meeting-assistant/],
    text: /\b(transcription|transcribed|note-?takers?|meeting assistants?)\b/i,
  },
};

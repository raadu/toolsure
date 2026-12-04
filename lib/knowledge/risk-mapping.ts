import type { RiskCategory } from "./incident-types";

/**
 * Maps AIID's MIT risk taxonomy (domain / subdomain, exact strings from the
 * export) and selected GMF technical failures onto ToolSure risk categories.
 * Unmapped or missing values yield no category (= unknown), never a guess.
 */
const SUBDOMAIN_MAP: Record<string, RiskCategory[]> = {
  "Compromise of privacy by obtaining, leaking or correctly inferring sensitive information": ["privacy"],
  "AI system security vulnerabilities and attacks": ["security"],
  "Lack of capability or robustness": ["reliability"],
  "False or misleading information": ["reliability", "misinformation"],
  "Pollution of information ecosystem and loss of consensus reality": ["misinformation"],
  "Disinformation, surveillance, and influence at scale": ["malicious-use", "misinformation"],
  "Fraud, scams, and targeted manipulation": ["malicious-use"],
  "Cyberattacks, weapon development or use, and mass harm": ["malicious-use", "security"],
  "Unfair discrimination and misrepresentation": ["discrimination"],
  "Unequal performance across groups": ["discrimination"],
  "Exposure to toxic content": ["harmful-content"],
  "Overreliance and unsafe use": ["human-interaction"],
  "Loss of human agency and autonomy": ["human-interaction"],
  "Lack of transparency or interpretability": ["safety"],
  "AI pursuing its own goals in conflict with human goals or values": ["safety"],
  "Increased inequality and decline in employment quality": ["socioeconomic"],
  "Power centralization and unfair distribution of benefits": ["socioeconomic"],
  "Economic and cultural devaluation of human effort": ["socioeconomic"],
  "Competitive dynamics": ["socioeconomic"],
  "Governance failure": ["socioeconomic"],
  "Environmental harm": ["socioeconomic"],
};

/** Fallback when only the domain is present. */
const DOMAIN_MAP: Record<string, RiskCategory[]> = {
  "Privacy & Security": ["privacy", "security"],
  "AI system safety, failures, and limitations": ["reliability"],
  Misinformation: ["misinformation"],
  "Malicious Actors & Misuse": ["malicious-use"],
  "Discrimination and Toxicity": ["discrimination"],
  "Human-Computer Interaction": ["human-interaction"],
  "Socioeconomic & Environmental Harms": ["socioeconomic"],
};

/** Confirmed GMF technical failures that clearly indicate a category. */
const TECHNICAL_FAILURE_MAP: Record<string, RiskCategory[]> = {
  "Unsafe Exposure or Access": ["security", "privacy"],
  "Unauthorized Data": ["privacy"],
  "Inadequate Anonymization": ["privacy"],
  "Adversarial Data": ["security"],
  "Lack of Adversarial Robustness": ["security"],
  "Distributional Bias": ["discrimination"],
  "Dataset Imbalance": ["discrimination"],
  "Misinformation Generation Hazard": ["misinformation"],
  "Generalization Failure": ["reliability"],
};

export const mapRiskCategories = (input: {
  riskDomain: string | null;
  riskSubdomain: string | null;
  technicalFailures?: readonly string[];
}): RiskCategory[] => {
  const out = new Set<RiskCategory>();
  const fromSub = input.riskSubdomain ? SUBDOMAIN_MAP[input.riskSubdomain] : undefined;
  const fromDomain = input.riskDomain ? DOMAIN_MAP[input.riskDomain] : undefined;
  (fromSub ?? fromDomain ?? []).forEach((c) => out.add(c));
  for (const failure of input.technicalFailures ?? []) {
    TECHNICAL_FAILURE_MAP[failure]?.forEach((c) => out.add(c));
  }
  return [...out];
};

/** Known MIT values, used by the importer to report unmapped strings. */
export const isKnownRiskValue = (domain: string | null, subdomain: string | null) =>
  (!subdomain || subdomain in SUBDOMAIN_MAP) && (!domain || domain in DOMAIN_MAP);

/**
 * Bilingual (sv/en) keyword hints that connect a company's intended usage or
 * policy text to risk categories. Deterministic: plain substring matches on
 * lowercased text. Used for ranking only; never written into the dataset.
 */
export const USAGE_CATEGORY_HINTS: Record<RiskCategory, readonly string[]> = {
  privacy: [
    "personal data", "personuppgift", "gdpr", "customer data", "kunddata", "kunduppgift",
    "privacy", "integritet", "confidential", "konfidentiell", "sekretess", "health",
    "hälsa", "patient", "hr", "employee", "anställd", "medarbetar", "salary", "lön",
    "meeting", "möte", "transcri", "transkri", "record", "inspelning", "email", "e-post",
  ],
  security: [
    "code", "kod", "source", "källkod", "developer", "utvecklar", "api key", "secret",
    "security", "säkerhet", "password", "lösenord", "agent", "automation", "automatisering",
    "plugin", "integration", "repository", "repo",
  ],
  reliability: [
    "advice", "råd", "legal", "juridisk", "medical", "medicinsk", "financial", "finansiell",
    "research", "research", "fact", "fakta", "report", "rapport", "analysis", "analys",
    "decision", "beslut", "customer support", "kundtjänst", "kundsupport", "translation",
    "översättning", "summar", "sammanfatt",
  ],
  misinformation: [
    "marketing", "marknadsföring", "content", "innehåll", "article", "artikel", "news",
    "nyhet", "social media", "sociala medier", "publish", "publicer",
  ],
  "harmful-content": ["children", "barn", "minor", "student", "elev", "image", "bild", "chat"],
  discrimination: [
    "recruit", "rekryter", "hiring", "anställning", "cv", "resume", "candidate", "kandidat",
    "applicant", "sökande", "performance review", "medarbetarsamtal", "credit", "kredit",
  ],
  "malicious-use": ["impersonat", "voice", "röst", "deepfake", "phishing", "fraud", "bedrägeri"],
  "human-interaction": [
    "customer support", "kundtjänst", "chatbot", "mental", "wellbeing", "välmående",
    "coaching", "therapy", "terapi",
  ],
  socioeconomic: ["copyright", "upphovsrätt", "intellectual property", "immateriell", "artist"],
  safety: ["autonomous", "autonom", "agent", "agentic"],
};

export const inferFocusCategories = (text: string): RiskCategory[] => {
  const lower = ` ${text.toLowerCase()} `;
  return (Object.keys(USAGE_CATEGORY_HINTS) as RiskCategory[]).filter((category) =>
    USAGE_CATEGORY_HINTS[category].some((hint) =>
      // Very short hints ("hr", "cv", "kod") must be whole words.
      hint.length <= 3 ? new RegExp(`[^\\p{L}]${hint}[^\\p{L}]`, "u").test(lower) : lower.includes(hint),
    ),
  );
};

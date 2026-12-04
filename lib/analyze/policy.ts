/**
 * Fits the (already redacted) policy into the prompt budget. Short policies
 * are sent whole. Longer ones keep the paragraphs about AI, data, security,
 * suppliers and confidentiality, in their original order, plus the headings.
 */

/** Paragraphs mentioning any of these (Swedish or English) are kept first. */
const RELEVANT = new RegExp(
  [
    "\\bai\\b", "ai-", "artificiell", "artificial", "chatgpt", "copilot", "gemini", "claude", "deepseek", "qwen",
    "llm", "språkmodell", "language model", "chatbot", "chattbot", "verktyg", "tool",
    "personuppgift", "personal data", "gdpr", "dataskydd", "data protection", "dpia", "konsekvensbedömning",
    "känslig", "sensitive", "konfidentiell", "confidential", "sekretess", "secret", "klassning", "classif",
    "säkerhet", "security", "incident", "lösenord", "password", "kryptering", "encrypt",
    "leverantör", "supplier", "vendor", "tredje", "third", "molntjänst", "cloud", "lagring", "storage",
    "kund", "customer", "client", "överföring", "transfer", "eu\\b", "ees", "eea",
  ].join("|"),
  "iu",
);

const HEADING = /^(?:\d+(?:\.\d+)*\.?\s+\S|[A-ZÅÄÖ][A-ZÅÄÖ0-9 ,&–-]{3,}$)/u;

export type PolicyExcerpt = {
  text: string;
  /** True when parts of the policy were left out to fit the budget. */
  trimmed: boolean;
  originalChars: number;
};

export function policyExcerpt(policy: string, maxChars: number): PolicyExcerpt {
  const clean = policy.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (clean.length <= maxChars) return { text: clean, trimmed: false, originalChars: policy.length };

  const lines = clean.split("\n");
  // Rank: headings and relevant lines first, then the rest, each in document order.
  const rank = (line: string) => (HEADING.test(line.trim()) ? 0 : RELEVANT.test(line) ? 1 : 2);
  const order = lines.map((line, i) => ({ line, i, r: rank(line) })).sort((a, b) => a.r - b.r || a.i - b.i);

  const marker = "[…]";
  const keep = new Set<number>();
  let used = 0;
  for (const { line, i } of order) {
    const cost = line.length + 1 + marker.length + 1;
    if (used + cost > maxChars) continue;
    keep.add(i);
    used += line.length + 1;
  }

  const out: string[] = [];
  let skipped = false;
  lines.forEach((line, i) => {
    if (keep.has(i)) {
      if (skipped) out.push(marker);
      out.push(line);
      skipped = false;
    } else if (line.trim()) {
      skipped = true;
    }
  });
  if (skipped) out.push(marker);
  return { text: out.join("\n").slice(0, maxChars), trimmed: true, originalChars: policy.length };
}

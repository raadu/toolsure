import { type Finding, makeFinding } from "./types";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Layer 3: words the company always wants hidden (company name, clients,
 * projects, people). Case-insensitive, whole words, including the Swedish
 * genitive ("Exempelbolagets") and English possessive ("Acme's").
 */
export function detectTerms(text: string, terms: string[]): Finding[] {
  const cleaned = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2))]
    // Longest first, so "Acme Group" wins over "Acme".
    .sort((a, b) => b.length - a.length);
  if (cleaned.length === 0) return [];

  const re = new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:${cleaned.map(escape).join("|")})(?:s|'s|’s|:s)?(?![\p{L}\p{N}])`,
    "giu",
  );
  return [...text.matchAll(re)].map((m) => makeFinding("term", m.index, m[0]));
}

/** Normalises a matched term for token numbering: "Exempelbolagets" -> "exempelbolaget". */
export function normaliseTerm(value: string, terms: string[]): string {
  const lower = value.toLowerCase();
  const hit = terms.find((t) => {
    const tl = t.trim().toLowerCase();
    return lower === tl || lower.startsWith(tl);
  });
  return (hit ?? value).trim().toLowerCase();
}

import {
  CONFIDENTIAL_PHRASES,
  CONFIDENTIAL_STAMPS,
  FINANCIAL_STEMS,
  FINANCIAL_WINDOW_WORDS,
  FINANCIAL_WORDS,
} from "./keywords";
import { type Finding, makeFinding } from "./types";

// A number: 1 250 000 | 1,250,000 | 1.250.000 | 2,5 | 1.2 | 450
const NUM = String.raw`(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d{1,3}(?:,\d{3})+(?!\d)|\d{1,3}(?:\.\d{3})+(?!\d)|\d+)(?:[.,]\d+)?`;
const SCALE = String.raw`(?:\s?(?:k|K|M|bn|mn|milj\.?|miljoner|miljarder|mdr|tusen|thousand|million|billion)(?![\p{L}]))`;
const CURRENCY_AFTER = String.raw`(?:\s?(?:kr|kronor|SEK|sek|MSEK|KSEK|TSEK|mkr|Mkr|tkr|mdkr|EUR|euro|USD|dollar|GBP|NOK|DKK|€|\$|£))`;
const CURRENCY_BEFORE = String.raw`(?:€|\$|£|SEK|EUR|USD|GBP|NOK|DKK)\s?`;

/** Money in any common format: "1 250 000 kr", "3 MSEK", "€40k", "$1.2M", "2,5 miljoner kronor". */
const MONEY = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:${CURRENCY_BEFORE}${NUM}${SCALE}?|${NUM}${SCALE}?${CURRENCY_AFTER}(?:\s?kronor)?)(?![\p{L}\p{N}])`,
  "gu",
);

/** A bare number or percentage, used for the keyword-context check. */
const NUMBER_OR_PERCENT = new RegExp(
  String.raw`(?<![\p{L}\p{N}.,\-/:])${NUM}(?:\s?(?:%|procent|percent))?(?![\p{L}\p{N}\-/:]|[.,]\d)`,
  "gu",
);

const WORD = /[\p{L}\p{N}]+/gu;

const isYear = (s: string) => /^(19|20)\d{2}$/.test(s);

const isFinancialWord = (w: string) => {
  const lower = w.toLowerCase();
  return FINANCIAL_WORDS.includes(lower) || FINANCIAL_STEMS.some((stem) => lower.startsWith(stem));
};

/** A sentence ends at . ! ? followed by whitespace, or at a blank line. */
const SENTENCE_END = /[.!?](?=\s|$)|\n\s*\n/g;

/** Only look at words in the same sentence, so a nearby heading ("7. Budget") does not count. */
function hasFinancialWordNear(text: string, start: number, end: number): boolean {
  let beforeText = text.slice(Math.max(0, start - 160), start);
  const lastEnd = [...beforeText.matchAll(SENTENCE_END)].at(-1);
  if (lastEnd) beforeText = beforeText.slice(lastEnd.index + lastEnd[0].length);

  let afterText = text.slice(end, end + 160);
  const firstEnd = afterText.search(SENTENCE_END);
  if (firstEnd !== -1) afterText = afterText.slice(0, firstEnd);

  const before = [...beforeText.matchAll(WORD)].slice(-FINANCIAL_WINDOW_WORDS).map((m) => m[0]);
  const after = [...afterText.matchAll(WORD)].slice(0, FINANCIAL_WINDOW_WORDS).map((m) => m[0]);
  return [...before, ...after].some(isFinancialWord);
}

/**
 * "Microsoft 365", "ISO/IEC 27001", "Article 4": a number right after a
 * capitalised word is a name or reference, not a figure. Unless that word is
 * itself financial ("Vinst 12 %").
 */
function followsName(text: string, start: number): boolean {
  const prev = text.slice(Math.max(0, start - 40), start).match(/([\p{L}]+)[\s/]*$/u)?.[1];
  return !!prev && /^\p{Lu}/u.test(prev) && !isFinancialWord(prev);
}

export function detectFinancial(text: string): Finding[] {
  const out: Finding[] = [];

  for (const m of text.matchAll(MONEY)) {
    out.push(makeFinding("amount", m.index, m[0].trimEnd()));
  }

  for (const m of text.matchAll(NUMBER_OR_PERCENT)) {
    const value = m[0];
    if (isYear(value)) continue; // "budget för 2026" keeps the year
    if (followsName(text, m.index)) continue;
    if (!hasFinancialWordNear(text, m.index, m.index + value.length)) continue;
    out.push(makeFinding("financial", m.index, value));
  }

  return out;
}

// ---------- Confidentiality markers ----------
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CONFIDENTIAL_PHRASE = new RegExp(
  String.raw`(?<![\p{L}])(?:${CONFIDENTIAL_PHRASES.map(escape).join("|")})(?![\p{L}])`,
  "iu",
);
const CONFIDENTIAL_STAMP = new RegExp(
  String.raw`(?<![\p{L}])(?:${CONFIDENTIAL_STAMPS.map(escape).join("|")})(?![\p{L}])`,
  "u",
);

/** Sentences, or lines without a full stop (headings, list items). */
const SENTENCE = /[^.!?\n]+(?:[.!?]+|(?=\n)|$)/g;

/** A numbered heading such as "8. Efterlevnad" or "5.3 Prohibited use". */
const HEADING = /^\s*\d+(?:\.\d+)*\.?\s+\p{Lu}/u;

const MAX_BLOCK = 1500;

/**
 * When a short stamp line ("KONFIDENTIELLT – får ej spridas") stands on its
 * own, the secret part is the paragraph below it: extend the flag until the
 * next heading or blank line.
 */
function blockEnd(text: string, from: number): number {
  let end = from;
  let lineBreak = text.indexOf("\n", from);
  while (lineBreak !== -1 && lineBreak < from + MAX_BLOCK) {
    const next = text.indexOf("\n", lineBreak + 1);
    const line = text.slice(lineBreak + 1, next === -1 ? text.length : next);
    if (line.trim() === "" || HEADING.test(line)) break;
    end = next === -1 ? text.length : next;
    lineBreak = next;
  }
  return end;
}

/** Flags confidential text for review. Not hidden by default. */
export function detectConfidential(text: string): Finding[] {
  const out: Finding[] = [];
  let coveredUntil = -1;
  for (const m of text.matchAll(SENTENCE)) {
    if (m.index < coveredUntil) continue;
    const raw = m[0];
    if (!CONFIDENTIAL_PHRASE.test(raw) && !CONFIDENTIAL_STAMP.test(raw)) continue;

    const start = m.index + (raw.length - raw.trimStart().length);
    let end = m.index + raw.trimEnd().length;
    const isStampLine = !/[.!?]$/.test(raw.trim()) && raw.trim().split(/\s+/).length <= 12;
    if (isStampLine) end = blockEnd(text, end);

    const value = text.slice(start, end).trimEnd();
    if (value) {
      out.push(makeFinding("confidential", start, value, true));
      coveredUntil = start + value.length;
    }
  }
  return out;
}

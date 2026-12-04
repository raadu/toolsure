import { type Finding, makeFinding } from "./types";

/** Every number, including dates and section numbers. */
const ANY_NUMBER = /(?<![\p{L}\p{N}])\d+(?:[.,:\-/]\d+)*/gu;

/** A capitalised word ("Anna", "Stockholm"). All-caps words like "GDPR" are skipped. */
const CAPITALISED = /(?<![\p{L}\p{N}])\p{Lu}\p{Ll}+(?![\p{L}\p{N}])/gu;

/** True when the word starts a sentence, a line or a list item. */
function startsSentence(text: string, index: number): boolean {
  const before = text.slice(0, index).trimEnd();
  if (before.length === 0) return true;
  if (/\n\s*$/.test(text.slice(0, index))) return true;
  return /[.!?:•–\-*"“(]$/.test(before);
}

/**
 * Strict mode: hides all numbers, and capitalised words in the middle of a
 * sentence (which catches most names of people, places and clients).
 */
export function detectStrict(text: string): Finding[] {
  const out: Finding[] = [];
  for (const m of text.matchAll(ANY_NUMBER)) out.push(makeFinding("number", m.index, m[0]));
  for (const m of text.matchAll(CAPITALISED)) {
    if (!startsSentence(text, m.index)) out.push(makeFinding("name", m.index, m[0]));
  }
  return out;
}

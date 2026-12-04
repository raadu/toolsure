import { ibanValid, luhnValid } from "./luhn";
import { type Finding, type FindingType, makeFinding } from "./types";

/** Runs a global regex and turns each (validated) match into a finding. */
function scan(
  text: string,
  re: RegExp,
  type: FindingType,
  accept: (match: RegExpExecArray) => boolean = () => true,
  /** Optional capture group to use as the finding instead of the whole match. */
  group?: number,
): Finding[] {
  const out: Finding[] = [];
  for (const m of text.matchAll(re)) {
    if (!accept(m)) continue;
    const value = group ? m[group] : m[0];
    if (!value) continue;
    const start = group ? m.index + m[0].lastIndexOf(value) : m.index;
    out.push(makeFinding(type, start, value));
  }
  return out;
}

const digitsOf = (s: string) => s.replace(/\D/g, "");

// ---------- Email ----------
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

// ---------- Swedish personnummer / samordningsnummer ----------
// 12 digits (YYYYMMDD-NNNN, dash optional) or 10 digits with a separator
// (YYMMDD-NNNN / YYMMDD+NNNN). A bare 10-digit number is too ambiguous.
const PERSONNUMMER = /(?<![\d-])(?:(19|20)(\d{6})-?(\d{4})|(\d{6})[-+](\d{4}))(?![\d-])/g;

function validPersonnummer(m: RegExpExecArray): boolean {
  const date = m[2] ?? m[4];
  const last = m[3] ?? m[5];
  const month = Number(date.slice(2, 4));
  let day = Number(date.slice(4, 6));
  if (day > 60) day -= 60; // samordningsnummer
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  return luhnValid(date + last);
}

// ---------- Organisationsnummer ----------
// NNNNNN-NNNN where the third digit is >= 2 (so it can never be a date).
const ORGNR = /(?<![\d-])(?:16)?(\d{2}[2-9]\d{3})-(\d{4})(?![\d-])/g;

// ---------- Phone numbers ----------
// Swedish (08-123 456 78, 070-123 45 67, +46 70 123 45 67) and international.
const PHONE = /(?<![\w+])(?:\+\d{1,3}|00\d{1,3}|0)[\s-]?\(?\d{1,4}\)?(?:[\s-]?\d{2,4}){1,4}(?![\d])/g;

// ---------- IBAN ----------
const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g;

// ---------- Payment cards ----------
const CARD = /(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g;

// ---------- Bankgiro / plusgiro (only with a context word) ----------
const GIRO = /\b(?:bankgiro|plusgiro|bg|pg)(?:-?(?:nummer|nr|number|no))?\.?:?\s*(\d{3,4}-\d{4}|\d{1,7}-\d)\b/gi;

// ---------- IPv4 ----------
const IPV4 = /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/g;

// ---------- Secrets: API keys and tokens ----------
const KNOWN_SECRET =
  /\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[abprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35}|glpat-[A-Za-z0-9_-]{20,})/g;
const LONG_TOKEN = /\b[A-Za-z0-9_-]{32,}\b/g;
const looksRandom = (s: string) => /\d/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s);

// ---------- URLs with a query string (may contain tokens or ids) ----------
const URL_WITH_QUERY = /https?:\/\/[^\s<>"')\]]+\?[^\s<>"')\]]+/g;

// ---------- Addresses ----------
const SE_STREET =
  /\b\p{Lu}[\p{Ll}-]*(?:gatan|vägen|gränd|gränden|torget|allén|stigen|backen|leden|plan|kajen|esplanaden)\s+\d{1,4}\s?[A-Za-z]?\b/gu;
const EN_STREET = /\b\d{1,5}\s+(?:\p{Lu}\p{Ll}+\s){1,3}(?:Street|St\.|Road|Rd\.|Avenue|Ave\.|Lane|Drive|Boulevard)/gu;
// Same line only ("111 22 Stockholm"), so the next line is never swallowed.
const SE_POSTCODE = /(?<!\d[ .,]?)\b\d{3} \d{2}[ \u00a0]+\p{Lu}\p{Ll}+(?:[ \u00a0]\p{Lu}\p{Ll}+)?/gu;

export function detectPatterns(text: string): Finding[] {
  return [
    ...scan(text, EMAIL, "email"),
    ...scan(text, PERSONNUMMER, "personalId", validPersonnummer),
    ...scan(text, ORGNR, "orgNumber", (m) => luhnValid(m[1] + m[2])),
    ...scan(text, PHONE, "phone", (m) => {
      const n = digitsOf(m[0]).length;
      return n >= 8 && n <= 13;
    }),
    ...scan(text, IBAN, "iban", (m) => ibanValid(m[0])),
    ...scan(text, CARD, "card", (m) => {
      const d = digitsOf(m[0]);
      return d.length >= 13 && d.length <= 19 && luhnValid(d);
    }),
    ...scan(text, GIRO, "bankAccount", () => true, 1),
    // Skip section numbers like 4.2.1.3, where every part is a single digit.
    ...scan(text, IPV4, "ip", (m) => m[0].split(".").some((part) => part.length > 1)),
    ...scan(text, KNOWN_SECRET, "secret"),
    ...scan(text, LONG_TOKEN, "secret", (m) => looksRandom(m[0])),
    ...scan(text, URL_WITH_QUERY, "url"),
    ...scan(text, SE_STREET, "address"),
    ...scan(text, EN_STREET, "address"),
    ...scan(text, SE_POSTCODE, "address"),
  ];
}

/**
 * Word stems that mark a nearby number as financial / business-sensitive.
 * Stems match the start of a word, so "vinst" also matches "vinsten" and
 * "vinstmarginal". Lower case. Easy to extend.
 */
export const FINANCIAL_STEMS = [
  // Swedish
  "budget",
  "omsättning",
  "intäkt",
  "vinst",
  "förlust",
  "rörelseresultat",
  "årsresultat",
  "resultaträkning",
  "ebitda",
  "ebit",
  "marginal",
  "lön",
  "bonus",
  "arvode",
  "prognos",
  "kostnad",
  "investering",
  "värdering",
  "pris",
  "avgift",
  "faktur",
  "skuld",
  "kassaflöde",
  "utdelning",
  "aktiekapital",
  // English
  "revenue",
  "profit",
  "loss",
  "margin",
  "salary",
  "salaries",
  "wage",
  "forecast",
  "valuation",
  "turnover",
  "cost",
  "price",
  "invoice",
  "debt",
  "cashflow",
  "dividend",
  "earnings",
  "income",
  "spend",
];

/**
 * Phrases that always mark text as confidential (any letter case).
 * The sentence is flagged for review, not hidden automatically.
 */
export const CONFIDENTIAL_PHRASES = [
  // Swedish
  "får ej spridas",
  "får inte spridas",
  "endast för internt bruk",
  "sekretessbelagd",
  "sekretessbelagt",
  "sekretessbelagda",
  // English
  "internal only",
  "internal use only",
  "do not distribute",
  "do not share",
  "not for distribution",
  "strictly private",
];

/**
 * Words that only count as a confidentiality stamp when written in capitals
 * ("KONFIDENTIELLT", "CONFIDENTIAL"). In normal case they are common in policy
 * rules ("konfidentiell information får inte…") and should not be flagged.
 */
export const CONFIDENTIAL_STAMPS = [
  "KONFIDENTIELL",
  "KONFIDENTIELLT",
  "KONFIDENTIELLA",
  "SEKRETESS",
  "HEMLIG",
  "HEMLIGT",
  "CONFIDENTIAL",
  "SECRET",
  "NDA",
];

/** Exact words (no prefix match), for short words that would match too much. */
export const FINANCIAL_WORDS = ["fee", "fees"];

/** How many words before/after a number are checked for a financial stem. */
export const FINANCIAL_WINDOW_WORDS = 6;

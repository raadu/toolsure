import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { extractPdfText, PdfError } from "@/lib/parse/pdf";
import { applyCovers, buildCovers, detect } from "./redact";

/**
 * End-to-end check on the fictional demo policies in /demo: the PDF is read
 * with the same code the browser uses, and every planted detail is hidden.
 */
const load = (lang: "sv" | "en") =>
  extractPdfText(new Uint8Array(readFileSync(`demo/kvarnbacken-tech-policy-${lang}.pdf`)));

const expected = {
  sv: {
    hidden: [
      ["orgNumber", "559012-3450"],
      ["address", "Exempelgatan 12"],
      ["address", "111 22 Stockholm"],
      ["email", "johan.ek@kvarnbackentech.se"],
      ["phone", "070-174 06 42"],
      ["email", "dataskydd@kvarnbackentech.se"],
      ["amount", "480 000 kr"],
      ["amount", "74 MSEK"],
      ["financial", "12 %"],
      ["personalId", "19121212-1212"],
    ],
    flagStart: "KONFIDENTIELLT – får ej spridas",
    flagEnd: "ledningsgruppen.",
  },
  en: {
    hidden: [
      ["orgNumber", "559012-3450"],
      ["address", "Exempelgatan 12"],
      ["address", "111 22 Stockholm"],
      ["email", "johan.ek@kvarnbackentech.se"],
      ["phone", "+46 70 174 06 42"],
      ["email", "dataskydd@kvarnbackentech.se"],
      ["amount", "SEK 480,000"],
      ["amount", "SEK 74 million"],
      ["financial", "12%"],
      ["personalId", "19121212-1212"],
    ],
    flagStart: "CONFIDENTIAL – internal only",
    flagEnd: "management team.",
  },
} as const;

describe.each(["sv", "en"] as const)("demo policy (%s)", (lang) => {
  test("reads all three pages", async () => {
    const { pageCount, text } = await load(lang);
    expect(pageCount).toBe(3);
    expect(text).toContain("Kvarnbacken Tech AB");
  });

  test("finds exactly the planted sensitive details", async () => {
    const { text } = await load(lang);
    const findings = detect(text);
    const hidden = findings.filter((f) => !f.flagOnly).map((f) => [f.type, f.value]);
    expect(hidden).toEqual(expected[lang].hidden);
  });

  test("flags the confidential budget block, including the paragraph below the stamp", async () => {
    const { text } = await load(lang);
    const flags = detect(text).filter((f) => f.flagOnly);
    expect(flags).toHaveLength(1);
    expect(flags[0].value.startsWith(expected[lang].flagStart)).toBe(true);
    expect(flags[0].value.endsWith(expected[lang].flagEnd)).toBe(true);
  });

  test("the text that would be sent contains none of the originals", async () => {
    const { text } = await load(lang);
    const terms = ["Kvarnbacken Tech AB", "Kvarnbacken", "Anna Lindqvist", "Johan Ek", "Sara Nordin"];
    const out = applyCovers(text, buildCovers(detect(text, { terms }), new Set(), terms));
    for (const [, value] of expected[lang].hidden) expect(out).not.toContain(value);
    for (const term of terms) expect(out.toLowerCase()).not.toContain(term.toLowerCase());
    expect(out).toContain("[TERM_1]");
  });
});

describe("PDF errors", () => {
  test("rejects files that are not PDFs", async () => {
    await expect(extractPdfText(new TextEncoder().encode("hello, not a pdf"))).rejects.toEqual(
      new PdfError("not-pdf"),
    );
  });
  test("rejects a corrupt PDF", async () => {
    await expect(extractPdfText(new TextEncoder().encode("%PDF-1.7 broken"))).rejects.toBeInstanceOf(PdfError);
  });
});

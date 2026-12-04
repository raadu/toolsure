import { describe, expect, test } from "vitest";
import { ibanValid, luhnValid } from "./luhn";
import { applyCovers, buildCovers, buildSegments, detect, manualFinding } from "./redact";
import type { Finding, FindingType } from "./types";

const none = new Set<string>();
const typesOf = (text: string, opts?: Parameters<typeof detect>[1]) =>
  detect(text, opts).map((f) => [f.type, f.value] as [FindingType, string]);
const found = (text: string, type: FindingType, value: string, opts?: Parameters<typeof detect>[1]) =>
  expect(typesOf(text, opts)).toContainEqual([type, value]);
const nothing = (text: string) => expect(detect(text).filter((f) => !f.flagOnly)).toEqual([]);
const redacted = (text: string, opts?: Parameters<typeof detect>[1]) =>
  applyCovers(text, buildCovers(detect(text, opts), none, opts?.terms));

describe("checksums", () => {
  test("luhn", () => {
    expect(luhnValid("8507099805")).toBe(true);
    expect(luhnValid("8507099806")).toBe(false);
  });
  test("iban", () => {
    expect(ibanValid("SE45 5000 0000 0583 9825 7466")).toBe(true);
    expect(ibanValid("SE45 5000 0000 0583 9825 7467")).toBe(false);
  });
});

describe("layer 1: patterns", () => {
  test("emails", () => found("Mejla anna.svensson@firma.se idag", "email", "anna.svensson@firma.se"));

  test("swedish and international phone numbers", () => {
    found("Ring 070-123 45 67 nu", "phone", "070-123 45 67");
    found("Växel 08-123 456 78.", "phone", "08-123 456 78");
    found("Call +46 70 174 06 42 today", "phone", "+46 70 174 06 42");
    found("Call +44 20 7946 0958", "phone", "+44 20 7946 0958");
  });

  test("personnummer: 10 and 12 digits, samordningsnummer", () => {
    found("Pnr 850709-9805.", "personalId", "850709-9805");
    found("Pnr 19121212-1212.", "personalId", "19121212-1212");
    found("Pnr 191212121212.", "personalId", "191212121212");
    found("Samordningsnr 121272-1219", "personalId", "121272-1219");
  });

  test("organisationsnummer", () => found("Org.nr 556677-8899", "orgNumber", "556677-8899"));
  test("IBAN", () => found("Konto SE45 5000 0000 0583 9825 7466.", "iban", "SE45 5000 0000 0583 9825 7466"));
  test("card number", () => found("Kort 4111 1111 1111 1111 används", "card", "4111 1111 1111 1111"));
  test("bankgiro needs a context word", () => {
    found("Betala till bankgiro 5050-1055.", "bankAccount", "5050-1055");
    nothing("Ärende 5050-1055 är stängt.");
  });
  test("IP address", () => found("Servern 192.168.10.24 är intern", "ip", "192.168.10.24"));
  test("API keys", () => {
    found("Nyckel: sk-proj-AbCdEf1234567890XyZ", "secret", "sk-proj-AbCdEf1234567890XyZ");
    found("token ghp_A1b2C3d4E5f6G7h8I9j0K1l2M3n4", "secret", "ghp_A1b2C3d4E5f6G7h8I9j0K1l2M3n4");
  });
  test("URLs with a query string", () =>
    found("Se https://app.example.com/x?token=abc123 här", "url", "https://app.example.com/x?token=abc123"));
  test("addresses", () => {
    found("Besök oss på Storgatan 12, 111 22 Stockholm.", "address", "Storgatan 12");
    found("Besök oss på Storgatan 12, 111 22 Stockholm.", "address", "111 22 Stockholm");
  });

  test("negatives: random numbers, dates, versions, sections", () => {
    nothing("Kundnummer 8507099806 och ärende 850709-9806.");
    nothing("Fastställd 2026-09-15, version 2.1, avsnitt 4.2.1.3, sida 3 av 12.");
    nothing("Inom 24 timmar och senast 30 dagar efter mötet, cirka 60 medarbetare.");
    nothing("Approved 2026-09-15. ISO/IEC 27001 and SOC 2 Type II. Article 4.");
  });
});

describe("layer 2: financial data", () => {
  test.each([
    ["Budgeten är 1 250 000 kr i år.", "1 250 000 kr"],
    ["Omsättning 3 MSEK.", "3 MSEK"],
    ["Kostar 2,5 mkr.", "2,5 mkr"],
    ["Arvode 12 tkr per månad.", "12 tkr"],
    ["Ram på SEK 2,5 milj. totalt.", "SEK 2,5 milj."],
    ["Det blev 2,5 miljoner kronor.", "2,5 miljoner kronor"],
    ["Budget €40k for tools.", "€40k"],
    ["Raised $1.2M last year.", "$1.2M"],
    ["Pay EUR 300 per seat.", "EUR 300"],
    ["The budget is SEK 480,000.", "SEK 480,000"],
    ["Revenue of SEK 74 million.", "SEK 74 million"],
  ])("money: %s", (text, value) => found(text, "amount", value));

  test("numbers near a financial word", () => {
    found("Vinsten ökade med 14 % i fjol.", "financial", "14 %");
    found("Budget för 2026: 450 000.", "financial", "450 000");
    found("A profit increase of 12% this year.", "financial", "12%");
  });

  test("keeps years, product names and unrelated numbers", () => {
    const text =
      "Budget för 2026: 450 000. Vinsten ökade med 12 % efter införandet av Microsoft 365 Copilot. Inom 72 timmar.\n7. Budget och uppföljning";
    const values = detect(text).map((f) => f.value);
    expect(values).not.toContain("2026");
    expect(values).not.toContain("365");
    expect(values).not.toContain("72");
    expect(values).not.toContain("7");
  });

  test("confidentiality: stamps and phrases are flagged, ordinary rule text is not", () => {
    const flags = (t: string) => detect(t).filter((f) => f.flagOnly).map((f) => f.value);
    expect(flags("Konfidentiell: kunddata och avtal.")).toEqual([]);
    expect(flags("Konfidentiell information får aldrig matas in.")).toEqual([]);
    expect(flags("Detta dokument får ej spridas.")).toEqual(["Detta dokument får ej spridas."]);
    expect(
      flags("7. Budget\nKONFIDENTIELLT – får ej spridas\nBudgeten är hög.\nFöljs upp kvartalsvis.\n8. Efterlevnad\nText."),
    ).toEqual(["KONFIDENTIELLT – får ej spridas\nBudgeten är hög.\nFöljs upp kvartalsvis."]);
  });
});

describe("layer 3: company terms", () => {
  test("case-insensitive, whole words, genitive", () => {
    const out = redacted("EXEMPELBOLAGET AB och Exempelbolagets kunder, inte Exempelbolaget2.", {
      terms: ["Exempelbolaget"],
    });
    expect(out).toBe("[TERM_1] AB och [TERM_1] kunder, inte Exempelbolaget2.");
  });
});

describe("strict mode", () => {
  test("hides numbers and mid-sentence capitalised words", () => {
    const out = redacted("Kontakta Anna Lindqvist i Stockholm före 15 maj. Sedan GDPR.", { strict: true });
    expect(out).toBe("Kontakta [NAME_1] [NAME_2] i [NAME_3] före [NUMBER_1] maj. Sedan GDPR.");
  });
});

describe("tokens and covers", () => {
  test("the same value gets the same token", () => {
    expect(redacted("a@b.se, c@d.se och a@b.se igen")).toBe("[EMAIL_1], [EMAIL_2] och [EMAIL_1] igen");
  });

  test("a finding switched off by the user stays visible", () => {
    const text = "Mejla a@b.se eller c@d.se";
    const findings = detect(text);
    const off = new Set([findings[0].id]);
    expect(applyCovers(text, buildCovers(findings, off))).toBe("Mejla a@b.se eller [EMAIL_1]");
  });

  test("a hidden confidential block covers the findings inside it", () => {
    const text = "Intro.\nKONFIDENTIELLT\nBudget 480 000 kr.\n8. Slut";
    const findings = detect(text);
    const flag = findings.find((f) => f.flagOnly)!;
    expect(applyCovers(text, buildCovers(findings, new Set([flag.id])))).toBe(
      "Intro.\n[CONFIDENTIAL_1]\n8. Slut",
    );
  });

  test("a manual selection overlapping a finding merges into one cover", () => {
    const text = "Ring Johan på 070-123 45 67 idag";
    const findings: Finding[] = [...detect(text), manualFinding(text, { start: 5, end: 16 })];
    expect(applyCovers(text, buildCovers(findings, none))).toBe("Ring [PHONE_1] idag");
  });

  test("segments render tokens, revealed findings and flags", () => {
    const text = "Mejla a@b.se. KONFIDENTIELLT: får ej spridas.";
    const findings = detect(text);
    const email = findings.find((f) => f.type === "email")!;
    const covers = buildCovers(findings, none);
    const segs = buildSegments(text, findings, none, covers);
    expect(segs.find((s) => s.cover)?.cover?.token).toBe("[EMAIL_1]");
    expect(segs.some((s) => s.flag && s.flagEnd)).toBe(true);

    const off = new Set([email.id]);
    const revealed = buildSegments(text, findings, off, buildCovers(findings, off));
    expect(revealed.find((s) => s.revealed)?.text).toBe("a@b.se");
  });
});

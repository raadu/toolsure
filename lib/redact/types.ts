export type FindingType =
  | "email"
  | "phone"
  | "personalId"
  | "orgNumber"
  | "iban"
  | "card"
  | "bankAccount"
  | "ip"
  | "secret"
  | "url"
  | "address"
  | "amount"
  | "financial"
  | "confidential"
  | "term"
  | "number"
  | "name"
  | "manual";

export type Finding = {
  /** Stable id: the same text gives the same id, so user choices survive re-detection. */
  id: string;
  type: FindingType;
  start: number;
  end: number;
  value: string;
  /**
   * Flagged for review but not hidden by default
   * (e.g. a sentence marked "konfidentiellt").
   */
  flagOnly?: boolean;
};

/** Token prefixes sent to the AI. English on purpose, so the format is consistent. */
export const TOKEN_PREFIX: Record<FindingType, string> = {
  email: "EMAIL",
  phone: "PHONE",
  personalId: "PERSONAL_ID",
  orgNumber: "ORG_NUMBER",
  iban: "IBAN",
  card: "CARD",
  bankAccount: "BANK_ACCOUNT",
  ip: "IP",
  secret: "SECRET",
  url: "URL",
  address: "ADDRESS",
  amount: "AMOUNT",
  financial: "FINANCIAL",
  confidential: "CONFIDENTIAL",
  term: "TERM",
  number: "NUMBER",
  name: "NAME",
  manual: "HIDDEN",
};

/** When two findings overlap, the higher priority wins (then the longer one). */
export const PRIORITY: Record<FindingType, number> = {
  secret: 100,
  personalId: 95,
  orgNumber: 90,
  iban: 90,
  card: 85,
  bankAccount: 85,
  email: 80,
  url: 75,
  phone: 70,
  ip: 65,
  address: 60,
  term: 55,
  amount: 50,
  financial: 40,
  name: 20,
  number: 10,
  manual: 5,
  confidential: 0,
};

export const makeFinding = (
  type: FindingType,
  start: number,
  value: string,
  flagOnly = false,
): Finding => ({
  id: `${type}:${start}:${start + value.length}`,
  type,
  start,
  end: start + value.length,
  value,
  ...(flagOnly ? { flagOnly } : {}),
});

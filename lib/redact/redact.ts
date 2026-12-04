import { detectConfidential, detectFinancial } from "./financial";
import { detectPatterns } from "./patterns";
import { detectStrict } from "./strict";
import { detectTerms, normaliseTerm } from "./terms";
import { type Finding, makeFinding, PRIORITY, TOKEN_PREFIX } from "./types";

export type DetectOptions = {
  /** Words to always hide (company name, clients, people...). */
  terms?: string[];
  /** Also hide every number and mid-sentence capitalised word. */
  strict?: boolean;
};

export type Range = { start: number; end: number };

const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

const beats = (a: Finding, b: Finding) =>
  PRIORITY[a.type] !== PRIORITY[b.type]
    ? PRIORITY[a.type] > PRIORITY[b.type]
    : a.end - a.start > b.end - b.start;

/**
 * Keeps one finding per piece of text: when findings overlap, the higher
 * priority (then the longer) one wins.
 */
function resolveOverlaps(findings: Finding[]): Finding[] {
  const ranked = [...findings].sort((a, b) => (beats(a, b) ? -1 : beats(b, a) ? 1 : a.start - b.start));
  const kept: Finding[] = [];
  for (const f of ranked) {
    if (!kept.some((k) => overlaps(k, f))) kept.push(f);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/** Finds everything sensitive in the text. Runs fully in the browser. */
export function detect(text: string, options: DetectOptions = {}): Finding[] {
  const hideable = resolveOverlaps([
    ...detectPatterns(text),
    ...detectFinancial(text),
    ...detectTerms(text, options.terms ?? []),
    ...(options.strict ? detectStrict(text) : []),
  ]);
  // Confidential sentences are flags that sit on top of other findings.
  return [...hideable, ...detectConfidential(text)].sort((a, b) => a.start - b.start || b.end - a.end);
}

/** A manual hide made by selecting text. */
export const manualFinding = (text: string, range: Range): Finding =>
  makeFinding("manual", range.start, text.slice(range.start, range.end));

/** Whether a finding is hidden, given the ids the user has flipped from the default. */
export const isHidden = (f: Finding, toggled: ReadonlySet<string>) =>
  f.flagOnly ? toggled.has(f.id) : !toggled.has(f.id);

/** A hidden stretch of text, possibly covering several findings. */
export type Cover = Range & { primary: Finding; ids: string[]; token: string };

const tokenKey = (f: Finding, terms: string[]) => {
  const value =
    f.type === "term"
      ? normaliseTerm(f.value, terms)
      : /\d/.test(f.value) && f.type !== "email" && f.type !== "url" && f.type !== "secret"
        ? f.value.replace(/[\s\-+]/g, "")
        : f.value.trim().toLowerCase();
  return `${f.type}|${value}`;
};

/**
 * Merges the hidden findings into non-overlapping covers, and gives each a
 * token like [EMAIL_1]. The same value always gets the same token.
 */
export function buildCovers(findings: Finding[], toggled: ReadonlySet<string>, terms: string[] = []): Cover[] {
  const hidden = findings
    .filter((f) => isHidden(f, toggled))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const merged: { start: number; end: number; members: Finding[] }[] = [];
  for (const f of hidden) {
    const last = merged.at(-1);
    if (last && f.start < last.end) {
      last.end = Math.max(last.end, f.end);
      last.members.push(f);
    } else {
      merged.push({ start: f.start, end: f.end, members: [f] });
    }
  }

  const counters = new Map<string, number>();
  const tokens = new Map<string, string>();
  return merged.map(({ start, end, members }) => {
    // The longest member names the cover (a hidden sentence beats the email inside it).
    const primary = members.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));
    const key = tokenKey(primary, terms);
    let token = tokens.get(key);
    if (!token) {
      const prefix = TOKEN_PREFIX[primary.type];
      const n = (counters.get(prefix) ?? 0) + 1;
      counters.set(prefix, n);
      token = `[${prefix}_${n}]`;
      tokens.set(key, token);
    }
    return { start, end, primary, ids: members.map((m) => m.id), token };
  });
}

/** The text exactly as it will be sent: every hidden part replaced by its token. */
export function applyCovers(text: string, covers: Cover[]): string {
  let out = "";
  let pos = 0;
  for (const c of covers) {
    out += text.slice(pos, c.start) + c.token;
    pos = c.end;
  }
  return out + text.slice(pos);
}

export type Segment = Range & {
  text: string;
  /** Hidden: render the token. */
  cover?: Cover;
  /** A finding the user chose to show: render the original, marked, so it can be hidden again. */
  revealed?: Finding;
  /** Inside a confidential sentence that is flagged but not hidden. */
  flag?: Finding;
  /** Last segment of a flagged sentence (place the "hide sentence" control after it). */
  flagEnd?: boolean;
};

/** Splits the text into segments for the review view. */
export function buildSegments(
  text: string,
  findings: Finding[],
  toggled: ReadonlySet<string>,
  covers: Cover[],
): Segment[] {
  const inCover = (r: Range) => covers.some((c) => overlaps(c, r));
  const revealed = findings.filter((f) => !f.flagOnly && !isHidden(f, toggled) && !inCover(f));
  const flags = findings.filter((f) => f.flagOnly && !isHidden(f, toggled));

  const cuts = new Set<number>([0, text.length]);
  for (const r of [...covers, ...revealed, ...flags]) {
    cuts.add(r.start);
    cuts.add(r.end);
  }
  // Never cut inside a cover.
  const points = [...cuts]
    .filter((p) => !covers.some((c) => p > c.start && p < c.end))
    .sort((a, b) => a - b);

  const segments: Segment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (start === end) continue;
    const range = { start, end };
    const cover = covers.find((c) => c.start === start && c.end === end);
    const flag = flags.find((f) => f.start <= start && end <= f.end);
    segments.push({
      start,
      end,
      text: text.slice(start, end),
      ...(cover ? { cover } : {}),
      ...(!cover ? { revealed: revealed.find((f) => f.start <= start && end <= f.end && overlaps(f, range)) } : {}),
      ...(flag ? { flag, flagEnd: end === flag.end } : {}),
    });
  }
  return segments;
}

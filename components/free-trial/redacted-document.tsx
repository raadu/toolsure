"use client";

import { useCallback, useRef, useState } from "react";
import { EyeOff, TriangleAlert } from "lucide-react";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import type { Cover, Range, Segment } from "@/lib/redact/redact";
import type { Finding } from "@/lib/redact/types";

type Props = {
  segments: Segment[];
  onShowCover: (cover: Cover) => void;
  onHideFinding: (finding: Finding) => void;
  onHideRange: (range: Range) => void;
};

/** Maps a DOM selection point to an offset in the original text. */
function offsetAt(node: Node, offset: number, edge: "start" | "end"): number | null {
  const el = (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element))?.closest<HTMLElement>(
    "[data-start]",
  );
  if (!el) return null;
  const start = Number(el.dataset.start);
  const end = Number(el.dataset.end);
  // Inside a token: snap to the edge of the hidden part.
  if (el.dataset.kind === "cover") return edge === "start" ? start : end;
  if (node.nodeType !== Node.TEXT_NODE) return edge === "start" ? start : end;
  return Math.min(start + offset, end);
}

export function RedactedDocument({ segments, onShowCover, onHideFinding, onHideRange }: Props) {
  const { dict } = useI18n();
  const t = dict.freeTrial.review;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<(Range & { top: number; left: number }) | null>(null);

  const readSelection = useCallback(() => {
    const sel = window.getSelection();
    const doc = docRef.current;
    const wrapper = wrapperRef.current;
    if (!sel || sel.isCollapsed || !doc || !wrapper || sel.rangeCount === 0) return setSelection(null);
    const range = sel.getRangeAt(0);
    if (!doc.contains(range.commonAncestorContainer)) return setSelection(null);

    const a = offsetAt(range.startContainer, range.startOffset, "start");
    const b = offsetAt(range.endContainer, range.endOffset, "end");
    if (a === null || b === null || b <= a) return setSelection(null);

    const rect = range.getBoundingClientRect();
    const box = wrapper.getBoundingClientRect();
    setSelection({
      start: a,
      end: b,
      // Keep the button inside the document box, even if the selection is partly scrolled away.
      top: Math.min(Math.max(rect.bottom - box.top + 8, 8), box.height - 48),
      left: Math.min(Math.max(rect.left - box.left, 8), box.width - 220),
    });
  }, []);

  const hideSelection = () => {
    if (!selection) return;
    onHideRange({ start: selection.start, end: selection.end });
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div
        ref={docRef}
        role="region"
        aria-label={t.documentLabel}
        tabIndex={0}
        onMouseUp={readSelection}
        onKeyUp={readSelection}
        onScroll={() => setSelection(null)}
        className="max-h-[70vh] overflow-auto rounded-2xl border bg-card p-5 text-[0.95rem] leading-8 whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-7"
      >
        {segments.map((seg) => {
          const typeLabel = (f: Finding) => t.types[f.type];
          let node: React.ReactNode;

          if (seg.cover) {
            const cover = seg.cover;
            node = (
              <button
                type="button"
                data-start={seg.start}
                data-end={seg.end}
                data-kind="cover"
                aria-pressed="true"
                aria-label={`${cover.token}. ${fmt(t.hiddenMark, { type: typeLabel(cover.primary) })}`}
                title={fmt(t.hiddenMark, { type: typeLabel(cover.primary) })}
                onClick={() => onShowCover(cover)}
                className="mx-px inline rounded bg-primary box-decoration-clone px-1 py-0.5 align-baseline font-mono text-[0.8em] leading-none font-medium text-primary-foreground outline-none hover:bg-primary/85 focus-visible:ring-3 focus-visible:ring-ring/60"
              >
                {cover.token}
              </button>
            );
          } else if (seg.revealed) {
            const finding = seg.revealed;
            node = (
              <button
                type="button"
                data-start={seg.start}
                data-end={seg.end}
                aria-pressed="false"
                aria-label={`${seg.text}. ${fmt(t.shownMark, { type: typeLabel(finding) })}`}
                title={fmt(t.shownMark, { type: typeLabel(finding) })}
                onClick={() => onHideFinding(finding)}
                className="inline rounded-sm bg-transparent text-left underline decoration-primary decoration-dashed decoration-2 underline-offset-4 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60"
              >
                {seg.text}
              </button>
            );
          } else {
            node = (
              <span data-start={seg.start} data-end={seg.end}>
                {seg.text}
              </span>
            );
          }

          if (!seg.flag) return <span key={seg.start}>{node}</span>;

          const flag = seg.flag;
          return (
            <span key={seg.start}>
              {seg.start === flag.start && (
                <span className="mr-1 inline-flex items-center gap-1 rounded-md bg-risk-medium px-1.5 py-0.5 align-middle text-xs font-semibold text-white">
                  <TriangleAlert aria-hidden="true" className="size-3.5" />
                  {t.flagHint}
                </span>
              )}
              <span className="bg-risk-medium-bg box-decoration-clone">{node}</span>
              {seg.flagEnd && (
                <button
                  type="button"
                  onClick={() => onHideFinding(flag)}
                  className="ml-1.5 inline-flex items-center gap-1 rounded-md border border-risk-medium/40 bg-background px-2 py-0.5 align-middle text-xs font-semibold text-risk-medium outline-none hover:bg-risk-medium-bg focus-visible:ring-3 focus-visible:ring-ring/60"
                >
                  <EyeOff aria-hidden="true" className="size-3.5" />
                  {t.hideFlag}
                </button>
              )}
            </span>
          );
        })}
      </div>

      {selection && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={hideSelection}
          style={{ top: selection.top, left: selection.left }}
          className="absolute z-10 inline-flex h-10 items-center gap-2 rounded-lg bg-foreground px-3 text-sm font-medium text-background shadow-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
        >
          <EyeOff aria-hidden="true" className="size-4" />
          {t.hideSelection}
        </button>
      )}
    </div>
  );
}

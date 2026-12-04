"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { toolById } from "@/data/tools";
import { Skeleton } from "@/components/ui/skeleton";
import { useSessionState } from "@/hooks/use-session-state";
import { useI18n } from "@/i18n/provider";
import {
  applyCovers,
  buildCovers,
  buildSegments,
  type Cover,
  detect,
  isHidden,
  manualFinding,
  type Range,
} from "@/lib/redact/redact";
import type { AnalyzeResult } from "@/lib/analyze/run";
import type { Finding } from "@/lib/redact/types";
import { ReviewStep } from "./review-step";
import { type Step, Stepper } from "./stepper";
import { ReportStep, type StoredReport } from "./report-step";
import { ToolsStep } from "./tools-step";
import { type LoadedDoc, UploadStep } from "./upload-step";

type TrialState = {
  step: Step;
  doc: LoadedDoc | null;
  /** Ids of findings the user flipped from their default (shown, or hidden for flags). */
  toggled: string[];
  /** Text the user selected and hid. */
  manual: Range[];
  terms: string[];
  strict: boolean;
  consent: boolean;
  /** Ids of the AI tools the company uses (see data/tools.ts). */
  tools: string[];
  /**
   * The finished report. Once it exists, the file, the filtered text and the
   * other choices are deleted, and the only way on is a new check.
   */
  report: StoredReport | null;
};

const INITIAL: TrialState = {
  step: "upload",
  doc: null,
  toggled: [],
  manual: [],
  terms: [],
  strict: false,
  consent: false,
  tools: [],
  report: null,
};

const STORAGE_KEY = "toolsure:free-trial:v3";

/** Trims whitespace from the ends of a selected range. */
function trimRange(text: string, { start, end }: Range): Range {
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  return { start, end };
}

export function FreeTrialWizard() {
  const { dict } = useI18n();
  const t = dict.freeTrial;
  const [state, setState, ready, reset] = useSessionState<TrialState>(STORAGE_KEY, INITIAL);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const text = state.doc?.text ?? "";
  const toggled = useMemo(() => new Set(state.toggled), [state.toggled]);

  const findings = useMemo<Finding[]>(() => {
    if (!text) return [];
    return [
      ...detect(text, { terms: state.terms, strict: state.strict }),
      ...state.manual.map((r) => manualFinding(text, r)),
    ];
  }, [text, state.terms, state.strict, state.manual]);

  const covers = useMemo(() => buildCovers(findings, toggled, state.terms), [findings, toggled, state.terms]);
  const segments = useMemo(() => buildSegments(text, findings, toggled, covers), [text, findings, toggled, covers]);
  const sentText = useMemo(() => applyCovers(text, covers), [text, covers]);
  const hiddenFindings = useMemo(() => findings.filter((f) => isHidden(f, toggled)), [findings, toggled]);

  // Move focus to the new step's heading, so keyboard and screen reader users follow along.
  useEffect(() => {
    if (!ready) return;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [state.step, ready]);

  const goTo = (step: Step) => setState((s) => ({ ...s, step }));
  // A finished report ends the check: keep only the report, drop the uploaded
  // policy and everything derived from it.
  const storeReport = useCallback(
    (report: StoredReport) => setState({ ...INITIAL, step: "report", report }),
    [setState],
  );
  const storeTranslation = useCallback(
    (locale: "sv" | "en", result: AnalyzeResult) =>
      setState((s) => (s.report ? { ...s, report: { ...s.report, results: { ...s.report.results, [locale]: result } } } : s)),
    [setState],
  );
  const finished = state.report !== null;

  /** Any change to what is hidden asks for consent again. */
  const updateRedactions = (change: (s: TrialState) => Partial<TrialState>) =>
    setState((s) => ({ ...s, ...change(s), consent: false }));

  const showCover = (cover: Cover) =>
    updateRedactions((s) => {
      const next = new Set(s.toggled);
      let manual = s.manual;
      for (const id of cover.ids) {
        const f = findings.find((x) => x.id === id);
        if (!f) continue;
        if (f.type === "manual") manual = manual.filter((r) => manualFinding(text, r).id !== id);
        else if (f.flagOnly) next.delete(id);
        else next.add(id);
      }
      return { toggled: [...next], manual };
    });

  const hideFinding = (f: Finding) =>
    updateRedactions((s) => {
      const next = new Set(s.toggled);
      if (f.flagOnly) next.add(f.id);
      else next.delete(f.id);
      return { toggled: [...next] };
    });

  const hideRange = (range: Range) => {
    const r = trimRange(text, range);
    if (r.end > r.start) updateRedactions((s) => ({ manual: [...s.manual, r] }));
  };

  if (!ready) {
    return (
      <div className="flex flex-col gap-6" aria-hidden="true">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  const heading =
    finished
      ? { title: t.report.title, intro: t.report.intro }
      : state.step === "upload"
      ? { title: t.title, intro: t.intro }
      : state.step === "review"
        ? { title: t.review.title, intro: t.review.intro }
        : state.step === "tools"
          ? { title: t.tools.title, intro: t.tools.intro }
          : { title: t.report.title, intro: t.report.intro };

  // Ignores ids saved before the tool list changed.
  const chosenTools = state.tools.flatMap((id) => toolById(id) ?? []);

  return (
    <div className="flex flex-col gap-10">
      <Stepper
        current={state.step}
        canGoTo={(step) =>
          !finished &&
          (step === "upload" ||
            (step === "review" && !!state.doc) ||
            (step === "tools" && state.consent) ||
            (step === "report" && state.consent && chosenTools.length > 0))
        }
        allDone={finished}
        onGoTo={goTo}
      />

      <header className="flex flex-col gap-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-bold tracking-tight text-balance outline-none sm:text-4xl"
        >
          {heading.title}
        </h1>
        {heading.intro && <p className="max-w-3xl text-lg text-pretty text-muted-foreground">{heading.intro}</p>}
      </header>

      {state.step === "upload" && !finished && (
        <UploadStep
          doc={state.doc}
          hiddenCount={hiddenFindings.length}
          onLoaded={(doc) => setState({ ...INITIAL, doc })}
          onClear={() => setState(INITIAL)}
          onNext={() => goTo("review")}
        />
      )}

      {state.step === "review" && !finished && state.doc && (
        <ReviewStep
          segments={segments}
          findings={findings}
          hiddenFindings={hiddenFindings}
          sentText={sentText}
          terms={state.terms}
          strict={state.strict}
          consent={state.consent}
          onShowCover={showCover}
          onHideFinding={hideFinding}
          onHideRange={hideRange}
          onTermsChange={(terms) => updateRedactions(() => ({ terms }))}
          onStrictChange={(strict) => updateRedactions(() => ({ strict }))}
          onConsentChange={(consent) => setState((s) => ({ ...s, consent }))}
          onBack={() => goTo("upload")}
          onContinue={() => goTo("tools")}
          onStartOver={reset}
        />
      )}

      {state.step === "tools" && !finished && (
        <ToolsStep
          selected={chosenTools.map((tool) => tool.id)}
          onChange={(tools) => setState((s) => ({ ...s, tools }))}
          onBack={() => goTo("review")}
          onNext={() => goTo("report")}
          onStartOver={reset}
        />
      )}

      {(state.step === "report" || finished) && (
        <ReportStep
          policyText={sentText}
          toolIds={chosenTools.map((tool) => tool.id)}
          stored={state.report}
          onStored={storeReport}
          onTranslated={storeTranslation}
          onBack={() => goTo("tools")}
          onStartOver={reset}
        />
      )}
    </div>
  );
}

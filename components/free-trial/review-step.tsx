"use client";

import { useId, useState } from "react";
import { ArrowLeft, ArrowRight, Info, Plus, RotateCcw, ShieldCheck, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import type { Cover, Range, Segment } from "@/lib/redact/redact";
import type { Finding, FindingType } from "@/lib/redact/types";
import { cn } from "@/lib/utils";
import { RedactedDocument } from "./redacted-document";

type Props = {
  segments: Segment[];
  findings: Finding[];
  hiddenFindings: Finding[];
  sentText: string;
  terms: string[];
  strict: boolean;
  consent: boolean;
  onShowCover: (cover: Cover) => void;
  onHideFinding: (finding: Finding) => void;
  onHideRange: (range: Range) => void;
  onTermsChange: (terms: string[]) => void;
  onStrictChange: (strict: boolean) => void;
  onConsentChange: (consent: boolean) => void;
  onBack: () => void;
  onContinue: () => void;
  onStartOver: () => void;
};

export function ReviewStep(props: Props) {
  const { dict } = useI18n();
  const t = dict.freeTrial.review;
  const [view, setView] = useState<"marked" | "sent">("marked");
  const ids = { terms: useId(), strict: useId(), consent: useId() };

  const counts = new Map<FindingType, number>();
  for (const f of props.hiddenFindings) counts.set(f.type, (counts.get(f.type) ?? 0) + 1);
  const openFlags = props.findings.filter((f) => f.flagOnly && !props.hiddenFindings.includes(f)).length;

  return (
    <div className="flex flex-col gap-8">
      {/* Summary */}
      <div className="flex flex-col gap-3">
        <p className="flex items-center gap-2 text-lg font-semibold text-risk-low">
          <ShieldCheck aria-hidden="true" className="size-5" />
          {fmt(t.summary, { count: props.hiddenFindings.length })}
        </p>
        <ul className="flex flex-wrap gap-2" aria-label={fmt(t.summary, { count: props.hiddenFindings.length })}>
          {[...counts].map(([type, n]) => (
            <li key={type} className="rounded-full border bg-card px-3 py-1 text-sm">
              {t.types[type]}: <span className="font-semibold">{n}</span>
            </li>
          ))}
        </ul>
        {openFlags > 0 && (
          <p className="flex items-center gap-2 text-sm font-medium text-risk-medium">
            <TriangleAlert aria-hidden="true" className="size-4" />
            {fmt(t.flagged, { count: openFlags })}
          </p>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Document */}
        <div className="flex min-w-0 flex-col gap-3">
          <div role="group" aria-label={t.viewLabel} className="flex w-fit rounded-lg border bg-muted p-0.5">
            {(["marked", "sent"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "h-10 rounded-md px-4 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  view === v ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {v === "marked" ? t.viewMarked : t.viewSent}
              </button>
            ))}
          </div>

          {view === "marked" ? (
            <>
              <RedactedDocument
                segments={props.segments}
                onShowCover={props.onShowCover}
                onHideFinding={props.onHideFinding}
                onHideRange={props.onHideRange}
              />
              <p className="text-sm text-muted-foreground">{t.selectTip}</p>
            </>
          ) : (
            <pre
              aria-label={t.sentLabel}
              tabIndex={0}
              className="max-h-[70vh] overflow-auto rounded-2xl border bg-muted/50 p-5 font-mono text-sm leading-7 whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-7"
            >
              {props.sentText}
            </pre>
          )}
        </div>

        {/* Options */}
        <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <TermsField terms={props.terms} onChange={props.onTermsChange} inputId={ids.terms} />

          <div className="flex items-start justify-between gap-4 rounded-xl border bg-card p-4">
            <div>
              <label htmlFor={ids.strict} className="font-medium">
                {t.strictLabel}
              </label>
              <p className="text-sm text-muted-foreground">{t.strictHelp}</p>
            </div>
            <Switch id={ids.strict} checked={props.strict} onCheckedChange={props.onStrictChange} className="mt-1" />
          </div>

          <p className="flex gap-2 text-sm text-muted-foreground">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t.namesNote}
          </p>
        </aside>
      </div>

      {/* Consent */}
      <div className="flex flex-col gap-5 rounded-2xl border-2 border-primary/30 bg-accent/40 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Checkbox
            id={ids.consent}
            checked={props.consent}
            onCheckedChange={(checked) => props.onConsentChange(checked === true)}
            className="mt-1 size-5"
          />
          <div>
            <label htmlFor={ids.consent} className="font-medium">
              {t.consent}
            </label>
            <p className="text-sm text-muted-foreground">{t.consentHelp}</p>
          </div>
        </div>
        {/* Mobile: primary action first. Larger screens: Back, Continue … Start over. */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button variant="outline" size="lg" className="order-2 sm:order-1" onClick={props.onBack}>
            <ArrowLeft aria-hidden="true" data-icon="inline-start" />
            {t.back}
          </Button>
          <Button size="lg" className="order-1 sm:order-2" disabled={!props.consent} onClick={props.onContinue}>
            {t.continue}
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </Button>
          <Button variant="ghost" size="lg" className="order-3 sm:ml-auto" onClick={props.onStartOver}>
            <RotateCcw aria-hidden="true" data-icon="inline-start" />
            {t.startOver}
          </Button>
        </div>
      </div>
    </div>
  );
}

function TermsField({
  terms,
  onChange,
  inputId,
}: {
  terms: string[];
  onChange: (terms: string[]) => void;
  inputId: string;
}) {
  const { dict } = useI18n();
  const t = dict.freeTrial.review;
  const [draft, setDraft] = useState("");

  const add = () => {
    const term = draft.trim();
    if (term.length >= 2 && !terms.some((x) => x.toLowerCase() === term.toLowerCase())) onChange([...terms, term]);
    setDraft("");
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <label htmlFor={inputId} className="font-medium">
        {t.termsLabel}
      </label>
      <p id={`${inputId}-help`} className="text-sm text-muted-foreground">
        {t.termsHelp}
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t.termsPlaceholder}
          aria-describedby={`${inputId}-help`}
          className="h-10"
        />
        <Button type="submit" variant="secondary" size="icon" aria-label={t.addTerm}>
          <Plus aria-hidden="true" />
        </Button>
      </form>
      {terms.length > 0 && (
        <ul className="flex flex-wrap gap-2 pt-1">
          {terms.map((term) => (
            <li key={term}>
              <button
                type="button"
                onClick={() => onChange(terms.filter((x) => x !== term))}
                aria-label={fmt(t.removeTerm, { term })}
                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-secondary px-3 text-sm font-medium text-secondary-foreground outline-none hover:bg-secondary/70 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {term}
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { ArrowLeft, Copy, LoaderCircle, Printer, RefreshCw, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { reportToText } from "@/components/report/report-text";
import { ReportView } from "@/components/report/report-view";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import type { AnalyzeResult } from "@/lib/analyze/run";

/** A finished report, stored with what it was made from. */
export type StoredReport = { key: string; locale: "sv" | "en"; result: AnalyzeResult };

type ErrorState = { code: "busy" | "timeout" | "not-configured" | "ai-error" | "network"; retryAfter?: number };

/** Small, stable hash so the stored report is redone when the policy or tools change. */
export function reportKey(policyText: string, toolIds: string[]) {
  let h = 5381;
  for (let i = 0; i < policyText.length; i++) h = (h * 33) ^ policyText.charCodeAt(i);
  return `${toolIds.join(",")}:${policyText.length}:${(h >>> 0).toString(36)}`;
}

const LOADING_STEP_MS = [0, 2500, 5000, 9000];
const MAX_AUTO_RETRIES = 2;

export function ReportStep({
  policyText,
  toolIds,
  stored,
  onStored,
  onBack,
  onStartOver,
}: {
  policyText: string;
  toolIds: string[];
  stored: StoredReport | null;
  onStored: (report: StoredReport) => void;
  onBack: () => void;
  onStartOver: () => void;
}) {
  const { dict, locale } = useI18n();
  const t = dict.freeTrial.report;
  const key = reportKey(policyText, toolIds);
  // A stored report is final: the policy it was made from has been deleted.
  const current = stored;

  const [loading, setLoading] = useState(!current);
  const [error, setError] = useState<ErrorState | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const autoRetries = useRef(0);
  const reportRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async () => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setLoading(true);
    setError(null);
    setStepIndex(0);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, policyText, tools: toolIds.map((id) => ({ id })) }),
        signal: abort.signal,
      });
      const data = await res.json().catch(() => null);
      if (abort.signal.aborted) return;
      if (res.ok && data?.report) {
        autoRetries.current = 0;
        onStored({ key, locale, result: data as AnalyzeResult });
        setLoading(false);
        return;
      }
      const code = data?.error;
      setError(
        code === "busy"
          ? { code, retryAfter: Math.min(90, Number(data.retryAfter) || 30) }
          : code === "timeout" || code === "not-configured"
            ? { code }
            : { code: "ai-error" },
      );
    } catch {
      if (abort.signal.aborted) return;
      setError({ code: "network" });
    }
    setLoading(false);
  }, [key, locale, policyText, toolIds, onStored]);

  // Ask for a report when there is none for these inputs. The abort on cleanup
  // also stops the duplicate request React makes in development.
  useEffect(() => {
    if (current) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starting a request for missing data
    void run();
    return () => controller.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Loading messages move on over time, so the wait feels shorter.
  useEffect(() => {
    if (!loading) return;
    const timers = LOADING_STEP_MS.slice(1).map((ms, i) => setTimeout(() => setStepIndex(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [loading]);

  // When the free AI quota is used up, count down and try again by itself (twice at most).
  useEffect(() => {
    if (error?.code !== "busy") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start of the countdown
    setCountdown(error.retryAfter ?? 30);
    const timer = setInterval(() => setCountdown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [error]);
  useEffect(() => {
    if (error?.code === "busy" && countdown === 0 && autoRetries.current < MAX_AUTO_RETRIES) {
      const timer = setTimeout(() => {
        autoRetries.current++;
        void run();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [countdown, error, run]);

  const print = () => {
    // Open the collapsed parts so they are printed too.
    reportRef.current?.querySelectorAll("details").forEach((d) => (d.open = true));
    window.print();
  };

  const copy = async () => {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(reportToText(current.result, dict));
      toast.success(t.copied);
    } catch {
      // Clipboard blocked: nothing else to do.
    }
  };

  // Before the report exists the visitor can still go back and change things.
  const navigation = (
    <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:flex-wrap sm:items-center">
      <Button size="lg" variant="outline" onClick={onBack}>
        <ArrowLeft aria-hidden="true" data-icon="inline-start" />
        {t.back}
      </Button>
      <Button size="lg" variant="ghost" className="sm:ml-auto" onClick={onStartOver}>
        <RotateCcw aria-hidden="true" data-icon="inline-start" />
        {dict.freeTrial.review.startOver}
      </Button>
    </div>
  );

  // After it exists, the only way on is a new check.
  const finishedActions = (
    <div className="flex flex-col gap-4 border-t pt-6 print:hidden">
      <p className="flex gap-2 text-sm text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t.cleared}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Button size="lg" onClick={print}>
          <Printer aria-hidden="true" data-icon="inline-start" />
          {t.print}
        </Button>
        <Button size="lg" variant="outline" onClick={copy}>
          <Copy aria-hidden="true" data-icon="inline-start" />
          {t.copy}
        </Button>
        <Button size="lg" variant="outline" className="sm:ml-auto" onClick={onStartOver}>
          <RotateCcw aria-hidden="true" data-icon="inline-start" />
          {t.newCheck}
        </Button>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <div role="status" aria-live="polite" className="flex items-start gap-3 rounded-xl border bg-card p-5">
          <LoaderCircle aria-hidden="true" className="mt-0.5 size-6 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
          <div>
            <p className="font-semibold">{t.loading.title}</p>
            <p className="text-muted-foreground">{t.loading.steps[stepIndex]}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t.loading.note}</p>
          </div>
        </div>
        <div aria-hidden="true" className="flex flex-col gap-4">
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
        {navigation}
      </div>
    );
  }

  if (error || !current) {
    const message =
      error?.code === "busy"
        ? fmt(t.errors.busy, { seconds: countdown })
        : error?.code === "timeout"
          ? t.errors.timeout
          : error?.code === "not-configured"
            ? t.errors.notConfigured
            : error?.code === "network"
              ? t.errors.network
              : t.errors.aiError;
    return (
      <div className="flex flex-col gap-6">
        <div role="alert" className="flex flex-col gap-4 rounded-xl border border-risk-medium/30 bg-risk-medium-bg p-5">
          <p className="flex gap-2 font-medium">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-risk-medium" />
            {message}
          </p>
          {error?.code !== "not-configured" && (
            <Button className="w-fit" onClick={() => void run()}>
              <RefreshCw aria-hidden="true" data-icon="inline-start" />
              {t.errors.retry}
            </Button>
          )}
        </div>
        {navigation}
      </div>
    );
  }

  return (
    <div ref={reportRef} className="flex flex-col gap-8">
      {current.locale !== locale && (
        <p className="rounded-xl border p-4 print:hidden">{t.otherLanguage}</p>
      )}
      <ReportView result={current.result} />
      {finishedActions}
    </div>
  );
}

"use client";

import { Check } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

export const STEPS = ["upload", "review", "tools", "report"] as const;
export type Step = (typeof STEPS)[number];

export function Stepper({
  current,
  canGoTo,
  onGoTo,
  allDone = false,
}: {
  current: Step;
  canGoTo: (step: Step) => boolean;
  onGoTo: (step: Step) => void;
  /** The check is finished: every step shows as done. */
  allDone?: boolean;
}) {
  const { dict } = useI18n();
  const t = dict.freeTrial.steps;
  const currentIndex = STEPS.indexOf(current);

  return (
    <nav aria-label={t.label} className="print:hidden">
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((step, i) => {
          const done = allDone || i < currentIndex;
          const active = i === currentIndex;
          const clickable = !active && canGoTo(step);
          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                  active && !done && "border-brand bg-brand text-brand-foreground",
                  done && "border-brand bg-brand text-brand-foreground",
                  !active && !done && "border-border text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-xs font-medium sm:text-sm",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {t[step]}
                <span className="sr-only"> {active ? t.current : done ? t.done : ""}</span>
              </span>
            </>
          );

          return (
            <li key={step} aria-current={active ? "step" : undefined} className="relative">
              <div
                aria-hidden="true"
                className={cn("mb-3 h-0.5 rounded-full", i <= currentIndex ? "bg-brand" : "bg-border")}
              />
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onGoTo(step)}
                  className="flex min-h-11 w-full flex-col items-center gap-1 rounded-md text-center outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-row sm:text-left"
                >
                  {content}
                </button>
              ) : (
                <div className="flex min-h-11 flex-col items-center gap-1 text-center sm:flex-row sm:text-left">
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

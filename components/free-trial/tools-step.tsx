"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Check, Info, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AI_TOOLS, type AiTool } from "@/data/tools";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

export function ToolIcon({ tool, className }: { tool: AiTool; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-14 shrink-0 items-center justify-center rounded-xl border bg-white p-2.5 text-black",
        className,
      )}
    >
      <Image src={tool.icon} alt="" width={36} height={36} unoptimized className="size-full" />
    </span>
  );
}

export function ToolsStep({
  selected,
  onChange,
  onBack,
  onNext,
  onStartOver,
}: {
  selected: string[];
  onChange: (ids: string[]) => void;
  onBack: () => void;
  onNext: () => void;
  onStartOver: () => void;
}) {
  const { dict } = useI18n();
  const t = dict.freeTrial.tools;
  const chosen = new Set(selected);

  const toggle = (id: string, on: boolean) =>
    // Keep the catalogue order, so the report lists tools the same way every time.
    onChange(AI_TOOLS.map((tool) => tool.id).filter((x) => (x === id ? on : chosen.has(x))));

  return (
    <div className="flex flex-col gap-8">
      <fieldset className="flex flex-col gap-4">
        <legend className="sr-only">{t.legend}</legend>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          {AI_TOOLS.map((tool) => {
            const on = chosen.has(tool.id);
            return (
              <li key={tool.id}>
                <label
                  className={cn(
                    "relative flex h-full min-h-24 cursor-pointer items-center gap-4 rounded-xl border bg-card p-4 pr-12 text-left transition-colors sm:min-h-36 sm:flex-col sm:items-start sm:justify-center sm:p-5",
                    "has-focus-visible:ring-4 has-focus-visible:ring-ring/40",
                    on ? "border-primary bg-accent ring-1 ring-primary" : "border-border hover:border-pine-500 hover:bg-pine-100",
                  )}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={on}
                    onChange={(e) => toggle(tool.id, e.target.checked)}
                  />
                  <ToolIcon tool={tool} />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-heading text-lg leading-tight font-semibold">{tool.name}</span>
                    <span className="text-sm text-muted-foreground">{tool.vendor}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute top-3 right-3 flex size-5 items-center justify-center rounded-full border",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background",
                    )}
                  >
                    {on && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <p aria-live="polite" className="text-sm font-medium text-muted-foreground">
          {selected.length > 0 ? fmt(t.selected, { count: selected.length }) : t.noneSelected}
        </p>
      </fieldset>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button size="lg" variant="brand" className="order-1 sm:order-2" disabled={selected.length === 0} onClick={onNext}>
            {t.next}
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </Button>
          <Button variant="outline" size="lg" className="order-2 sm:order-1" onClick={onBack}>
            <ArrowLeft aria-hidden="true" data-icon="inline-start" />
            {t.back}
          </Button>
          <Button variant="ghost" size="lg" className="order-3 sm:ml-auto" onClick={onStartOver}>
            <RotateCcw aria-hidden="true" data-icon="inline-start" />
            {dict.freeTrial.review.startOver}
          </Button>
        </div>
        <p className="flex max-w-2xl gap-2 text-muted-foreground">
          <Info aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
          {t.nextInfo}
        </p>
      </div>
    </div>
  );
}

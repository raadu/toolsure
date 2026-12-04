import { Fragment } from "react";
import Link from "next/link";
import { ArrowRight, EyeOff } from "lucide-react";
import { RiskBadge, type RiskLevel } from "@/components/report/risk-badge";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";

export function Hero({ locale, dict }: { locale: Locale; dict: Dictionary["home"]["hero"] }) {
  return (
    <section aria-labelledby="hero-title" className="border-b">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-14 px-4 py-16 sm:px-6 sm:py-24 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16">
        <div>
          <p className="text-sm font-medium text-primary">{dict.eyebrow}</p>
          <h1
            id="hero-title"
            className="mt-4 text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl"
          >
            <KeepHyphenatedWords text={dict.title} />
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground sm:text-xl">{dict.subtitle}</p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <Link
              href={`/${locale}/free-trial`}
              className={cn(
                buttonVariants({ size: "lg" }),
                "cta-wave w-full border-cta-border bg-cta font-semibold text-cta-foreground hover:bg-cta-hover sm:w-auto",
              )}
            >
              {dict.cta}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Link>
            <p className="text-sm text-muted-foreground">{dict.ctaNote}</p>
          </div>
        </div>

        <ReportPreview dict={dict.preview} />
      </div>
    </section>
  );
}

/** Stops words like "AI-verktyg" from breaking at the hyphen in large headings. */
function KeepHyphenatedWords({ text }: { text: string }) {
  return text.split(" ").map((word, i) => (
    <Fragment key={i}>
      {i > 0 && " "}
      {word.includes("-") ? <span className="whitespace-nowrap">{word}</span> : word}
    </Fragment>
  ));
}

/** A small version of the real report, so visitors see what they will get. */
function ReportPreview({ dict }: { dict: Dictionary["home"]["hero"]["preview"] }) {
  return (
    <figure className="w-full">
      <div className="rounded-xl border bg-card">
        <div className="flex flex-col gap-1 border-b px-5 py-4 sm:px-6">
          <p className="font-heading text-lg font-semibold">{dict.title}</p>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <EyeOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {dict.hidden}
          </p>
        </div>

        <ul className="divide-y">
          {dict.rows.map((row) => (
            <li key={row.tool} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="font-medium">{row.tool}</p>
                <p className="text-sm text-muted-foreground">{row.note}</p>
              </div>
              <RiskBadge level={row.risk as RiskLevel} label={dict.risk[row.risk as RiskLevel]} />
            </li>
          ))}
        </ul>

        <p className="border-t px-5 py-4 text-sm text-muted-foreground sm:px-6">{dict.alternative}</p>
      </div>
      <figcaption className="mt-3 text-sm text-muted-foreground">{dict.label}</figcaption>
    </figure>
  );
}

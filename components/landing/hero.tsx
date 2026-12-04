import { Fragment } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, EyeOff, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";

const riskStyle = {
  high: { icon: ShieldAlert, className: "bg-risk-high-bg text-risk-high" },
  medium: { icon: TriangleAlert, className: "bg-risk-medium-bg text-risk-medium" },
  low: { icon: ShieldCheck, className: "bg-risk-low-bg text-risk-low" },
} as const;

type Risk = keyof typeof riskStyle;

export function Hero({ locale, dict }: { locale: Locale; dict: Dictionary["home"]["hero"] }) {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden border-b bg-gradient-to-b from-accent/70 via-background to-background"
    >
      {/* Soft grid backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:3rem_3rem] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] opacity-60"
      />

      <div className="mx-auto grid min-h-[calc(100svh-4rem)] w-full max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:py-24">
        <div className="text-center lg:text-left">
          <p className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-sm font-medium text-secondary-foreground">
            <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
            {dict.eyebrow}
          </p>
          <h1
            id="hero-title"
            className="mt-6 text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl"
          >
            <KeepHyphenatedWords text={dict.title} />
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-pretty text-muted-foreground sm:text-xl lg:mx-0">
            {dict.subtitle}
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link href={`/${locale}/free-trial`} className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}>
              {dict.cta}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Link>
            <p className="text-sm text-muted-foreground">{dict.ctaNote}</p>
          </div>
        </div>

        <ReportPreview dict={dict.preview} />
      </div>

      <a
        href="#use-cases"
        className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 rounded-md px-3 py-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 md:flex"
      >
        {dict.scrollHint}
        <ChevronDown aria-hidden="true" className="size-4 motion-safe:animate-bounce" />
      </a>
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

/** Illustrative mock of the report, so visitors see what they will get. */
function ReportPreview({ dict }: { dict: Dictionary["home"]["hero"]["preview"] }) {
  return (
    <figure className="mx-auto w-full max-w-md lg:max-w-none">
      <div className="rounded-2xl border bg-card p-5 shadow-xl shadow-primary/5 sm:p-6">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <p className="font-heading text-lg font-semibold">{dict.title}</p>
          <span className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
            <EyeOff aria-hidden="true" className="size-3.5" />
            {dict.hidden}
          </span>
        </div>

        <ul className="mt-5 space-y-3">
          {dict.rows.map((row) => {
            const style = riskStyle[row.risk as Risk];
            const Icon = style.icon;
            return (
              <li key={row.tool} className="flex items-center justify-between gap-3 rounded-xl border p-3">
                <div className="min-w-0">
                  <p className="font-medium">{row.tool}</p>
                  <p className="text-sm text-muted-foreground">{row.note}</p>
                </div>
                <span
                  className={cn(
                    "flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                    style.className,
                  )}
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                  {dict.risk[row.risk as Risk]}
                </span>
              </li>
            );
          })}
        </ul>

        <p className="mt-5 flex items-center gap-2 text-sm font-medium text-primary">
          <ShieldCheck aria-hidden="true" className="size-4" />
          {dict.alternative}
        </p>
      </div>
      <figcaption className="mt-3 text-center text-sm text-muted-foreground">{dict.label}</figcaption>
    </figure>
  );
}

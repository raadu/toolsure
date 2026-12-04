"use client";

import { ChevronDown, ExternalLink, Info, ListChecks, Quote, ShieldAlert, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { IncidentEvidence } from "@/components/report/incident-evidence";
import { RiskBadge, severityLevel } from "@/components/report/risk-badge";
import { ToolIcon } from "@/components/free-trial/tools-step";
import { toolById } from "@/data/tools";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import type { Cve } from "@/lib/analyze/nvd";
import type { AnalyzeResult, SourceRegulation } from "@/lib/analyze/run";
import type { Risk, ToolAssessment } from "@/lib/analyze/schema";
import { cn } from "@/lib/utils";

const INTL = { sv: "sv-SE", en: "en-GB" } as const;

const linkClass =
  "rounded-sm text-primary underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-3 focus-visible:ring-ring/50";

/** A collapsible block; open by default when printing (see ReportStep). */
export function Disclosure({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="group rounded-xl border bg-background">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-2 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="border-t px-4 py-4">{children}</div>
    </details>
  );
}

export function ReportView({ result }: { result: AnalyzeResult }) {
  const { dict, locale } = useI18n();
  const t = dict.freeTrial.report;
  const { report, sources, meta } = result;
  const date = new Intl.DateTimeFormat(INTL[locale], { dateStyle: "medium", timeStyle: "short" });
  const day = new Intl.DateTimeFormat(INTL[locale], { dateStyle: "medium", timeZone: "UTC" });
  const missing = meta.missingTools.flatMap((id) => toolById(id)?.name ?? []);

  return (
    <div className="flex flex-col gap-8">
      {/* Summary */}
      <section
        aria-labelledby="report-summary"
        className="flex flex-col gap-5 rounded-2xl border-2 border-primary/20 bg-card p-5 sm:p-8"
      >
        <div className="flex flex-col gap-3">
          <h2 id="report-summary" className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            {t.overall}
          </h2>
          <RiskBadge level={report.summary.overallRisk} label={t.levels[report.summary.overallRisk]} size="lg" />
          <p className="max-w-3xl text-xl font-semibold text-pretty sm:text-2xl">{report.summary.headline}</p>
        </div>
        {report.summary.topActions.length > 0 && (
          <div>
            <h3 className="flex items-center gap-2 font-semibold">
              <ListChecks aria-hidden="true" className="size-5 text-primary" />
              {t.topActions}
            </h3>
            <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-6">
              {report.summary.topActions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ol>
          </div>
        )}
        <p className="text-sm text-muted-foreground">{fmt(t.generated, { date: date.format(new Date(meta.generatedAt)) })}</p>
      </section>

      {/* Notes about the data behind the report */}
      {(meta.policyTrimmed || meta.removedCitations > 0 || missing.length > 0) && (
        <ul className="flex flex-col gap-2 rounded-xl bg-muted/60 p-4 text-sm" aria-label={t.sourcesLabel}>
          {meta.policyTrimmed && <Note>{t.notes.policyTrimmed}</Note>}
          {meta.removedCitations > 0 && <Note>{fmt(t.notes.removed, { count: meta.removedCitations })}</Note>}
          {missing.length > 0 && <Note>{fmt(t.notes.missing, { tools: missing.join(", ") })}</Note>}
        </ul>
      )}

      {/* One card per tool */}
      {report.tools.map((tool) => (
        <ToolCard
          key={tool.toolId}
          tool={tool}
          result={result}
          day={day}
        />
      ))}

      {/* Rules behind the report, disclaimers */}
      <section aria-labelledby="report-rules" className="flex flex-col gap-4">
        <h2 id="report-rules" className="text-xl font-semibold">
          {t.rules.heading}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {sources.regulations.map((rule) => (
            <li key={rule.id} className="flex flex-col gap-1 rounded-xl border bg-card p-4 text-sm">
              <span className="font-semibold">{ruleLabel(rule, t.laws)}</span>
              <span>{rule.title}</span>
              <span className="text-muted-foreground">
                {fmt(rule.appliesFrom <= meta.generatedAt.slice(0, 10) ? t.rules.applies : t.rules.appliesFrom, {
                  date: day.format(new Date(`${rule.appliesFrom}T00:00:00Z`)),
                })}
              </span>
              <a href={rule.url} target="_blank" rel="noopener noreferrer" className={cn(linkClass, "mt-1 inline-flex w-fit items-center gap-1")}>
                {t.rules.open}
                <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 border-t pt-4 text-sm text-muted-foreground">
          <p className="flex gap-2">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t.disclaimer}
          </p>
          <p>{t.nvdNotice}</p>
        </div>
      </section>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
      <span>{children}</span>
    </li>
  );
}

export const ruleLabel = (rule: SourceRegulation, laws: Record<string, string>) =>
  rule.law === "gdpr" || rule.law === "ai-act" ? `${laws[rule.law]} ${rule.reference}` : rule.reference;

function ToolCard({ tool, result, day }: { tool: ToolAssessment; result: AnalyzeResult; day: Intl.DateTimeFormat }) {
  const { dict, locale } = useI18n();
  const t = dict.freeTrial.report;
  const info = toolById(tool.toolId);
  const incidents = result.sources.incidents[tool.toolId];
  const cves = result.sources.cves[tool.toolId] ?? [];
  const cveFailed = result.meta.cveLookupFailed.includes(tool.toolId);
  const headingId = `tool-${tool.toolId}`;

  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-6 rounded-2xl border bg-card p-5 break-inside-avoid-page sm:p-8">
      <header className="flex flex-wrap items-center gap-4">
        {info && <ToolIcon tool={info} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={headingId} className="text-2xl font-bold">
            {info?.name ?? tool.toolId}
          </h2>
          {info && <span className="text-muted-foreground">{info.vendor}</span>}
        </div>
        <RiskBadge level={tool.riskLevel} label={t.levels[tool.riskLevel]} />
      </header>

      <p className="text-lg text-pretty">{tool.verdict}</p>

      {tool.risks.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="flex items-center gap-2 text-lg font-semibold">
            <ShieldAlert aria-hidden="true" className="size-5 text-primary" />
            {t.risks}
          </h3>
          <ul className="flex flex-col gap-3">
            {tool.risks.map((risk, i) => (
              <RiskItem key={i} risk={risk} toolId={tool.toolId} result={result} />
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {tool.actions.length > 0 && (
          <section>
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <ListChecks aria-hidden="true" className="size-5 text-primary" />
              {t.actions}
            </h3>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-6">
              {tool.actions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </section>
        )}
        {tool.alternatives.length > 0 && (
          <section>
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <Sparkles aria-hidden="true" className="size-5 text-primary" />
              {t.alternatives}
            </h3>
            <ul className="mt-2 flex flex-col gap-2">
              {tool.alternatives.map((alt) => (
                <li key={alt.name}>
                  <span className="font-semibold">{alt.name}</span>
                  <span className="text-muted-foreground"> – {alt.why}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="flex flex-col gap-3">
        {incidents && (
          <Disclosure summary={fmt(t.incidentsToggle, { count: incidents.ranked.length })}>
            <IncidentEvidence
              incidents={incidents.ranked}
              dict={dict.incidents}
              locale={locale}
              providerName={incidents.providerName ?? undefined}
              headingLevel={3}
            />
          </Disclosure>
        )}
        <Disclosure summary={fmt(t.cves.heading, { count: cves.length })}>
          <CveList cves={cves} failed={cveFailed} day={day} />
        </Disclosure>
      </div>
    </article>
  );
}

function RiskItem({ risk, toolId, result }: { risk: Risk; toolId: string; result: AnalyzeResult }) {
  const { dict } = useI18n();
  const t = dict.freeTrial.report;
  const rules = risk.regulationIds.flatMap((id) => result.sources.regulations.find((r) => r.id === id) ?? []);
  const incidents = risk.incidentIds.flatMap((id) => {
    const n = Number(id.replace(/\D/g, ""));
    return result.sources.incidents[toolId]?.ranked.find((r) => r.incident.id === n) ?? [];
  });
  const cves = risk.cveIds.flatMap((id) => result.sources.cves[toolId]?.find((c) => c.id === id) ?? []);
  const hasSources = rules.length + incidents.length + cves.length > 0;

  return (
    <li className="flex flex-col gap-2 rounded-xl border bg-background p-4">
      <span className="w-fit rounded-md bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
        {t.categories[risk.category]}
      </span>
      <h4 className="font-semibold">{risk.title}</h4>
      <p className="text-pretty text-muted-foreground">{risk.explanation}</p>
      {risk.policyQuote && (
        <blockquote className="flex gap-2 border-l-4 border-primary/40 pl-3 text-sm">
          <Quote aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            <span className="font-semibold">{t.policyQuote}: </span>”{risk.policyQuote}”
          </span>
        </blockquote>
      )}
      {hasSources && (
        <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
          <span className="text-muted-foreground">{t.sourcesLabel}:</span>
          {rules.map((rule) => (
            <SourceChip key={rule.id} href={rule.url} title={rule.title}>
              {ruleLabel(rule, t.laws)}
            </SourceChip>
          ))}
          {incidents.map(({ incident }) => (
            <SourceChip key={incident.id} href={incident.url} title={incident.title}>
              <span className="max-w-[16rem] truncate">{incident.title}</span>
            </SourceChip>
          ))}
          {cves.map((cve) => (
            <SourceChip key={cve.id} href={cve.url} title={cve.description}>
              {cve.id}
            </SourceChip>
          ))}
        </div>
      )}
    </li>
  );
}

function SourceChip({ href, title, children }: { href: string; title: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-full border bg-card px-3 py-1 text-sm font-medium text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
    </a>
  );
}

function CveList({ cves, failed, day }: { cves: Cve[]; failed: boolean; day: Intl.DateTimeFormat }) {
  const { dict } = useI18n();
  const t = dict.freeTrial.report.cves;
  if (failed) return <p className="text-sm text-muted-foreground">{t.failed}</p>;
  if (cves.length === 0) return <p className="text-sm text-muted-foreground">{t.none}</p>;
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-muted-foreground">{t.intro}</p>
      <ul className="flex flex-col gap-3">
        {cves.map((cve) => (
          <li key={cve.id} className="flex flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2">
              <a href={cve.url} target="_blank" rel="noopener noreferrer" className={cn(linkClass, "font-semibold")}>
                {cve.id}
              </a>
              <RiskBadge
                level={severityLevel(cve.severity)}
                label={`${cve.severity ? t.severity[cve.severity] : t.unrated}${cve.score ? ` ${cve.score}` : ""}`}
              />
              <time dateTime={cve.published} className="text-muted-foreground">
                {day.format(new Date(`${cve.published}T00:00:00Z`))}
              </time>
            </span>
            <span className="line-clamp-3 text-muted-foreground">{cve.description}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

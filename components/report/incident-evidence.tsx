import { Fragment, useId, type ReactNode } from "react";
import { ChevronDown, ExternalLink, Info, Lightbulb } from "lucide-react";
import { badgeVariants } from "@/components/ui/badge";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
// Value imports only from the small catalog module. Everything from
// incidents.ts is type-only so the ~1 MB dataset never reaches a client bundle.
import { AIID_ATTRIBUTION, getProvider, getTool } from "@/lib/knowledge/aiid-catalog";
import type { ProviderRole, RiskCategory, TechnologyKind } from "@/lib/knowledge/incident-types";
import type { DataQualityNote, RankedIncident, RelevanceReason } from "@/lib/knowledge/incidents";
import { cn } from "@/lib/utils";

type IncidentsDict = Dictionary["incidents"];

export interface IncidentEvidenceProps {
  incidents: RankedIncident[];
  dict: IncidentsDict;
  locale: Locale;
  /** Display name of the assessed tool's provider, e.g. "OpenAI". */
  providerName?: string;
  dataQualityNotes?: DataQualityNote[];
  /** Heading level of the section title. Default 2. */
  headingLevel?: 2 | 3 | 4;
}

const INTL_LOCALE: Record<Locale, string> = { sv: "sv-SE", en: "en-GB" };

/** Replaces `{key}` placeholders with React nodes (links, text). */
function fillNodes(template: string, values: Record<string, ReactNode>): ReactNode {
  return template.split(/\{(\w+)\}/).map((part, i) =>
    // Odd indexes are placeholder names.
    i % 2 === 1 ? <Fragment key={i}>{values[part] ?? `{${part}}`}</Fragment> : part,
  );
}

/** Replaces `{key}` placeholders with plain strings. */
const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);

function formatDate(iso: string, locale: Locale, fallback: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return fallback;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

const linkClass =
  "rounded-sm font-medium text-primary underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function IncidentEvidence({
  incidents,
  dict,
  locale,
  providerName,
  dataQualityNotes = [],
  headingLevel = 2,
}: IncidentEvidenceProps) {
  const titleId = useId();
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const SubHeading = `h${headingLevel + 1}` as "h3" | "h4" | "h5";
  const list = new Intl.ListFormat(INTL_LOCALE[locale], { type: "conjunction" });

  const resolveProvider = (providerId?: string) =>
    providerName ?? (providerId ? getProvider(providerId)?.name : undefined) ?? dict.unknownProvider;
  const techList = (kinds: TechnologyKind[]) => list.format(kinds.map((k) => dict.technologies[k]));
  const categoryList = (cats: RiskCategory[]) => list.format(cats.map((c) => dict.riskCategories[c]));

  function reasonText(reason: RelevanceReason): string {
    switch (reason.type) {
      case "product":
        return fill(dict.reasons.product, { product: getTool(reason.toolId)?.name ?? reason.toolId });
      case "provider-role":
        return fill(dict.reasons["provider-role"], { provider: resolveProvider(reason.providerId) });
      case "similar-technology":
        return fill(dict.reasons["similar-technology"], { technologies: techList(reason.technologies) });
      case "usage-technology":
        return fill(dict.reasons["usage-technology"], { technologies: techList(reason.technologies) });
      case "risk-category":
        return fill(dict.reasons["risk-category"], { categories: categoryList(reason.categories) });
      case "usage-terms":
        return fill(dict.reasons["usage-terms"], { terms: list.format(reason.terms) });
      case "sector":
        return fill(dict.reasons.sector, { sectors: list.format(reason.sectors) });
    }
  }

  const notes = [...new Set(dataQualityNotes)];
  // Provider name for notes: explicit prop, else whatever the incidents tell us.
  const noteProviderId = incidents
    .flatMap((r) => r.reasons)
    .find((r): r is Extract<RelevanceReason, { type: "provider-role" }> => r.type === "provider-role")?.providerId;
  const noteProvider = resolveProvider(noteProviderId);

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-5">
      <div>
        <Heading id={titleId} className="font-heading text-xl font-semibold">
          {dict.heading}
          {providerName && <span className="sr-only"> ({providerName})</span>}
        </Heading>
        <p className="mt-1 text-sm text-muted-foreground">{dict.intro}</p>
      </div>

      {notes.length > 0 && (
        <div role="note" aria-label={dict.dataQualityLabel} className="rounded-xl border bg-muted/60 p-4 text-sm">
          <ul className="flex flex-col gap-2">
            {notes.map((note) => (
              <li key={note} className="flex gap-2">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{fill(dict.dataQualityNotes[note], { provider: noteProvider })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {incidents.length === 0 ? (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <p className="font-semibold">{dict.empty.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{dict.empty.text}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {incidents.map((ranked) => {
            const { incident, matchLevel, providerRoles, reasons } = ranked;
            const categories = [...new Set(incident.riskCategories)];
            const roleProviderId = reasons.find(
              (r): r is Extract<RelevanceReason, { type: "provider-role" }> => r.type === "provider-role",
            )?.providerId;
            const roleProvider = resolveProvider(roleProviderId);
            const reasonTexts = [...new Set(reasons.map(reasonText))];

            return (
              <li key={incident.id}>
                <details className="group rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10">
                  <summary className="flex min-h-11 cursor-pointer list-none gap-3 rounded-xl p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 flex-1 flex-col gap-2">
                      <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <time dateTime={incident.date}>
                          {formatDate(incident.date, locale, dict.unknownDate)}
                        </time>
                        <span className="sr-only">{dict.riskCategoriesLabel}:</span>
                        {categories.length > 0 ? (
                          categories.map((cat) => (
                            <span key={cat} className={cn(badgeVariants({ variant: "secondary" }), "h-auto whitespace-normal")}>
                              {dict.riskCategories[cat]}
                            </span>
                          ))
                        ) : (
                          <span className={cn(badgeVariants({ variant: "outline" }), "h-auto whitespace-normal")}>{dict.riskCategories.unknown}</span>
                        )}
                      </span>
                      <span className="font-semibold text-foreground">{incident.title}</span>
                      <span className="line-clamp-2 text-sm text-muted-foreground">{incident.description}</span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    />
                  </summary>

                  <div className="flex flex-col gap-4 border-t px-4 pt-4 pb-4 text-sm">
                    {/* Facts from the source */}
                    <div>
                      <SubHeading className="font-semibold">{dict.relationshipLabel}</SubHeading>
                      <p className="mt-1">
                        <span className="font-medium">{dict.matchLevel[matchLevel].label}.</span>{" "}
                        <span className="text-muted-foreground">{dict.matchLevel[matchLevel].description}</span>
                      </p>
                      {providerRoles.length > 0 && (
                        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                          {[...new Set<ProviderRole>(providerRoles)].map((role) => (
                            <li key={role}>{fill(dict.providerRole[role], { provider: roleProvider })}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {reasonTexts.length > 0 && (
                      <div>
                        <SubHeading className="font-semibold">{dict.reasonsLabel}</SubHeading>
                        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                          {reasonTexts.map((text) => (
                            <li key={text}>{text}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <a
                      href={incident.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${dict.source}: ${fill(dict.sourceAriaLabel, { id: String(incident.id) })}`}
                      className={cn(linkClass, "inline-flex min-h-11 w-fit items-center gap-1.5")}
                    >
                      {dict.source}
                      <ExternalLink aria-hidden="true" className="size-4" />
                    </a>

                    {/* ToolSure's own advice, kept visually apart from the source facts */}
                    {categories.length > 0 && (
                      <div
                        className="rounded-lg border-2 border-dashed border-primary/30 bg-accent/40 p-4"
                      >
                        <SubHeading className="flex items-center gap-2 font-semibold">
                          <Lightbulb aria-hidden="true" className="size-4 text-primary" />
                          {dict.mitigation.heading}
                        </SubHeading>
                        <p className="mt-1 text-xs text-muted-foreground">{dict.mitigation.note}</p>
                        <ul className="mt-2 list-disc pl-5">
                          {categories.map((cat) => (
                            <li key={cat}>{dict.mitigation.items[cat]}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}

      <details className="group rounded-xl border text-sm">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          {dict.limitations.title}
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <ul className="list-disc px-4 pb-4 pl-9 text-muted-foreground">
          {dict.limitations.items.map((item) => (
            <li key={item} className="mt-1">
              {item}
            </li>
          ))}
        </ul>
      </details>

      <footer className="text-xs text-muted-foreground">
        <p>
          {fillNodes(dict.attribution.text, {
            source: (
              <a href={AIID_ATTRIBUTION.sourceUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                {dict.attribution.source}
                <span className="sr-only"> {dict.attribution.newTab}</span>
              </a>
            ),
            license: (
              <a href={AIID_ATTRIBUTION.licenseUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                {dict.attribution.license}
                <span className="sr-only"> {dict.attribution.newTab}</span>
              </a>
            ),
          })}
          {". "}
          <a href={AIID_ATTRIBUTION.termsUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {dict.attribution.terms}
            <span className="sr-only"> {dict.attribution.newTab}</span>
          </a>
        </p>
      </footer>
    </section>
  );
}

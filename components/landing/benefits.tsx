import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";

export function Benefits({ locale, dict }: { locale: Locale; dict: Dictionary["home"]["benefits"] }) {
  const [lead, ...rest] = dict.items;

  return (
    <section id="benefits" aria-labelledby="benefits-title" className="scroll-mt-16 border-t py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading id="benefits-title" eyebrow={dict.eyebrow} title={dict.title} intro={dict.intro} />

        <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-16">
          {/* The main promise, shown with what the AI really receives */}
          <div className="reveal flex flex-col gap-6 self-start rounded-xl bg-muted p-6 sm:p-8">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight">{lead.title}</h3>
              <p className="mt-3 text-lg text-muted-foreground">{lead.text}</p>
            </div>
            <figure className="rounded-lg border bg-background p-5">
              <figcaption className="text-sm font-medium text-muted-foreground">{dict.example.label}</figcaption>
              <p className="mt-3 leading-8">
                <Tokens text={dict.example.text} />
              </p>
            </figure>
          </div>

          <ul className="divide-y border-y">
            {rest.map((item) => (
              <li key={item.id} className="reveal py-5">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 text-muted-foreground">{item.text}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* How it works: shows how little effort it takes */}
        <div className="reveal mt-20 sm:mt-28">
          <h3 className="text-2xl font-semibold tracking-tight">{dict.steps.title}</h3>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
            {dict.steps.items.map((step, i) => (
              <li key={step.title} className="border-t pt-5">
                <span aria-hidden="true" className="font-heading text-sm font-semibold text-primary tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="mt-2 text-lg font-semibold">{step.title}</p>
                <p className="mt-1 text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="reveal mt-20 flex flex-col items-start gap-6 border-t pt-12 sm:mt-28 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{dict.cta.title}</p>
          <Link
            href={`/${locale}/free-trial`}
            className={cn(
              buttonVariants({ size: "lg" }),
              "cta-wave w-full border-cta-border bg-cta font-semibold text-cta-foreground hover:bg-cta-hover sm:w-auto",
            )}
          >
            {dict.cta.button}
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Shows codes like [EMAIL_1] the same way as on the review screen. */
function Tokens({ text }: { text: string }) {
  return text.split(/(\[[A-Z_]+_\d+\])/).map((part, i) =>
    /^\[[A-Z_]+_\d+\]$/.test(part) ? (
      <span
        key={i}
        className="mx-px rounded bg-primary px-1 py-0.5 font-mono text-[0.8em] font-medium text-primary-foreground"
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

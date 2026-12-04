import Link from "next/link";
import {
  ArrowRight,
  Clock,
  EyeOff,
  FileText,
  Landmark,
  Newspaper,
  Replace,
  type LucideIcon,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";

const icons: Record<string, LucideIcon> = {
  privacy: EyeOff,
  policy: FileText,
  regulations: Landmark,
  incidents: Newspaper,
  alternatives: Replace,
  fast: Clock,
};

export function Benefits({ locale, dict }: { locale: Locale; dict: Dictionary["home"]["benefits"] }) {
  return (
    <section id="benefits" aria-labelledby="benefits-title" className="border-y bg-muted/60 py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading id="benefits-title" eyebrow={dict.eyebrow} title={dict.title} intro={dict.intro} />

        <ul className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {dict.items.map((item) => {
            const Icon = icons[item.id] ?? FileText;
            return (
              <li key={item.id} className="reveal flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 text-muted-foreground">{item.text}</p>
                </div>
              </li>
            );
          })}
        </ul>

        {/* How it works: shows how little effort it takes */}
        <div className="reveal mt-20">
          <h3 className="text-center text-2xl font-semibold">{dict.steps.title}</h3>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {dict.steps.items.map((step, i) => (
              <li key={step.title} className="relative rounded-2xl border bg-card p-6">
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-full bg-accent font-heading font-bold text-primary"
                >
                  {i + 1}
                </span>
                <p className="mt-4 font-semibold">{step.title}</p>
                <p className="mt-1 text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="reveal mt-16 flex flex-col items-center gap-5 text-center">
          <p className="max-w-xl text-2xl font-semibold text-balance">{dict.cta.title}</p>
          <Link href={`/${locale}/free-trial`} className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}>
            {dict.cta.button}
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </Link>
        </div>
      </div>
    </section>
  );
}

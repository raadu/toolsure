import { Briefcase, Calculator, Code, Megaphone, UserSearch, Users, type LucideIcon } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import { SectionHeading } from "./section-heading";

const icons: Record<string, LucideIcon> = {
  consulting: Briefcase,
  it: Code,
  agency: Megaphone,
  recruitment: UserSearch,
  finance: Calculator,
  hr: Users,
};

export function UseCases({ dict }: { dict: Dictionary["home"]["useCases"] }) {
  return (
    <section id="use-cases" aria-labelledby="use-cases-title" className="py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading id="use-cases-title" eyebrow={dict.eyebrow} title={dict.title} intro={dict.intro} />

        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {dict.items.map((item) => {
            const Icon = icons[item.id] ?? Briefcase;
            return (
              <li key={item.id} className="reveal rounded-2xl border bg-card p-6 transition-shadow hover:shadow-md">
                <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-muted-foreground">{item.why}</p>
              </li>
            );
          })}
        </ul>

        <div className="reveal mt-16 rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:px-10">
          <h3 className="text-2xl font-semibold">{dict.whyNow.title}</h3>
          <ul className="mt-6 grid gap-8 md:grid-cols-3">
            {dict.whyNow.items.map((item, i) => (
              <li key={item.title} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="font-heading text-3xl font-bold text-primary-foreground/60 tabular-nums"
                >
                  0{i + 1}
                </span>
                <div>
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-1 text-primary-foreground/85">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

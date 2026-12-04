import type { Dictionary } from "@/i18n/dictionaries";
import { SectionHeading } from "./section-heading";

export function UseCases({ dict }: { dict: Dictionary["home"]["useCases"] }) {
  return (
    <section id="use-cases" aria-labelledby="use-cases-title" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <SectionHeading
            id="use-cases-title"
            eyebrow={dict.eyebrow}
            title={dict.title}
            intro={dict.intro}
            className="lg:sticky lg:top-28 lg:self-start"
          />

          <ul className="divide-y border-y">
            {dict.items.map((item) => (
              <li key={item.id} className="reveal grid gap-1 py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="text-muted-foreground">{item.why}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="reveal mt-20 sm:mt-28">
          <h3 className="text-2xl font-semibold tracking-tight">{dict.whyNow.title}</h3>
          <ul className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
            {dict.whyNow.items.map((item) => (
              <li key={item.title} className="border-t-2 border-foreground pt-5">
                <p className="text-lg font-semibold">{item.title}</p>
                <p className="mt-2 text-muted-foreground">{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

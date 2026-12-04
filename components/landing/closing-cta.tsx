import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";

/** The page's last word: one dark band with the main action. */
export function ClosingCta({ locale, dict }: { locale: Locale; dict: Dictionary["home"]["benefits"]["cta"] }) {
  return (
    <section aria-labelledby="closing-cta-title" className="bg-primary text-primary-foreground">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-8 px-4 py-20 sm:px-6 sm:py-24 md:flex-row md:items-center md:justify-between">
        <h2 id="closing-cta-title" className="max-w-xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {dict.title}
        </h2>
        <Link
          href={`/${locale}/free-trial`}
          className={cn(
            buttonVariants({ size: "lg" }),
            "cta-wave w-full border-cta-border bg-cta font-semibold text-cta-foreground [--wave-color:var(--pine-200)] hover:bg-cta-hover sm:w-auto",
          )}
        >
          {dict.button}
          <ArrowRight aria-hidden="true" data-icon="inline-end" />
        </Link>
      </div>
    </section>
  );
}

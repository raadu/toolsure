import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Construction } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/free-trial">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: `${dict.freeTrial.title} – ToolSure` };
}

// Placeholder: the free trial flow is designed in a later step.
export default async function FreeTrialPage({ params }: PageProps<"/[lang]/free-trial">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-6 px-4 py-20 text-center sm:px-6">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
        <Construction aria-hidden="true" className="size-7" />
      </span>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{dict.freeTrial.title}</h1>
      <p className="text-lg text-pretty text-muted-foreground">{dict.freeTrial.body}</p>
      <Link href={`/${lang}`} className={buttonVariants({ variant: "outline" })}>
        <ArrowLeft aria-hidden="true" data-icon="inline-start" />
        {dict.freeTrial.back}
      </Link>
    </section>
  );
}

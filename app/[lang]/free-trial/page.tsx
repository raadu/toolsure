import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FreeTrialWizard } from "@/components/free-trial/wizard";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export async function generateMetadata({ params }: PageProps<"/[lang]/free-trial">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: `${dict.freeTrial.title} – ToolSure` };
}

export default async function FreeTrialPage({ params }: PageProps<"/[lang]/free-trial">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <FreeTrialWizard />
    </section>
  );
}

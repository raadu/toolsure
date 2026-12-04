import { notFound } from "next/navigation";
import { Benefits } from "@/components/landing/benefits";
import { ClosingCta } from "@/components/landing/closing-cta";
import { Hero } from "@/components/landing/hero";
import { Team } from "@/components/landing/team";
import { UseCases } from "@/components/landing/use-cases";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <>
      <Hero locale={lang} dict={dict.home.hero} />
      <UseCases dict={dict.home.useCases} />
      <Benefits dict={dict.home.benefits} />
      <Team locale={lang} dict={dict.home.team} />
      <ClosingCta locale={lang} dict={dict.home.benefits.cta} />
    </>
  );
}

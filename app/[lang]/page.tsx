import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

// Placeholder home page. The full landing page is built in step 2.
export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center sm:px-6">
      <Badge variant="secondary">{dict.home.comingSoon}</Badge>
      <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        {dict.home.title}
      </h1>
      <p className="max-w-2xl text-lg text-pretty text-muted-foreground">{dict.home.subtitle}</p>
    </section>
  );
}

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { HeaderCta } from "./header-cta";
import { LanguageSwitcher } from "./language-switcher";

const navLinkClass =
  "flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

export function SiteHeader({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const home = `/${locale}`;

  return (
    <header className="sticky top-0 print:hidden z-40 border-b bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href={home}
          aria-label={dict.header.home}
          className="flex min-h-11 items-center gap-2 rounded-md font-heading text-xl font-bold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ShieldCheck aria-hidden="true" className="size-6 text-primary" />
          ToolSure
        </Link>

        <nav aria-label={dict.header.mainNav} className="hidden md:block">
          <ul className="flex items-center gap-1">
            <li>
              <Link href={`${home}#use-cases`} className={navLinkClass}>
                {dict.nav.useCases}
              </Link>
            </li>
            <li>
              <Link href={`${home}#benefits`} className={navLinkClass}>
                {dict.nav.benefits}
              </Link>
            </li>
            <li>
              <Link href={`${home}#team`} className={navLinkClass}>
                {dict.nav.team}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <HeaderCta href={`${home}/free-trial`} label={dict.nav.cta} />
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}

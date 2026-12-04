"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOCALE_COOKIE, locales, type Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/** Swaps the language segment of the current path, keeping the rest. */
function pathFor(pathname: string, target: Locale) {
  const segments = pathname.split("/");
  segments[1] = target;
  return segments.join("/") || `/${target}`;
}

function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

export function LanguageSwitcher() {
  const pathname = usePathname();
  const { locale: current, dict } = useI18n();

  return (
    <nav aria-label={dict.language.label}>
      <ul className="flex h-10 rounded-lg border bg-muted p-0.5">
        {locales.map((locale) => {
          const active = locale === current;
          return (
            <li key={locale}>
              <Link
                href={pathFor(pathname, locale)}
                hrefLang={locale}
                lang={locale}
                aria-current={active ? "true" : undefined}
                onClick={() => rememberLocale(locale)}
                className={cn(
                  "flex h-full min-w-10 items-center justify-center rounded-md px-3 text-sm font-medium uppercase transition-colors",
                  "outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span aria-hidden="true">{locale}</span>
                <span className="sr-only">{dict.language[locale]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

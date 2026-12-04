export const locales = ["sv", "en"] as const;

export type Locale = (typeof locales)[number];

/** Swedish is the default language. */
export const defaultLocale: Locale = "sv";

/** Cookie that remembers the visitor's chosen language. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const hasLocale = (value: string | undefined): value is Locale =>
  locales.includes(value as Locale);

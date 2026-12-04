import "server-only";

import type sv from "@/messages/sv.json";
import type { Locale } from "./config";

export type Dictionary = typeof sv;

// Typing the loaders as Promise<Dictionary> makes TypeScript fail the build
// if en.json drifts out of shape from sv.json.
const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  sv: () => import("@/messages/sv.json").then((m) => m.default),
  en: () => import("@/messages/en.json").then((m) => m.default),
};

export const getDictionary = (locale: Locale) => dictionaries[locale]();

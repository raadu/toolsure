/** Fills {placeholders} in a translated string: fmt("{count} sidor", { count: 3 }). */
export const fmt = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));

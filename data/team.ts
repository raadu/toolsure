import type { Locale } from "@/i18n/config";

export type TeamMember = {
  name: string;
  /** Shown under the name, per language. */
  role: Record<Locale, string>;
  /** Path under /public, e.g. "/team/anna.jpg". Square images work best. */
  image: string;
  linkedin: string;
  email: string;
  website?: string;
};

// TODO: replace the placeholder photos with real ones.
export const team: TeamMember[] = [
  {
    name: "Raiyad Raad",
    role: {
      sv: "Fullstackutvecklare (öppen för nya jobb)",
      en: "Fullstack Developer (Open to get hired)",
    },
    image: "/team/placeholder.svg",
    linkedin: "https://www.linkedin.com/in/raiyadraad",
    email: "raiyad.raad@gmail.com",
    website: "https://raadu.github.io",
  },
  {
    name: "Anton Stark",
    role: { sv: "Mjukvaruutvecklare", en: "Software Developer" },
    image: "/team/placeholder.svg",
    linkedin: "https://www.linkedin.com/in/anton-stark-4b8632213",
    email: "ant.stark@hotmail.com",
  },
];

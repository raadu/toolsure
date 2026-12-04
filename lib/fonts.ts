import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
  Familjen_Grotesk,
} from "next/font/google";

/** Body text: designed by the Braille Institute for maximum legibility. */
const body = Atkinson_Hyperlegible_Next({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/** Headings: a grotesk by the Stockholm agency Familjen. */
const display = Familjen_Grotesk({
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/** Code and redaction tokens, e.g. [EMAIL_1]. */
const mono = Atkinson_Hyperlegible_Mono({
  variable: "--font-code",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const fontVariables = `${body.variable} ${display.variable} ${mono.variable}`;

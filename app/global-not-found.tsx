import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "404 – ToolSure",
};

// Shown for URLs that match no route. It renders outside the [lang] layout,
// so it is bilingual.
export default function GlobalNotFound() {
  return (
    <html lang="sv" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col items-center justify-center gap-6 px-4 text-center">
        <p className="text-6xl font-semibold text-primary">404</p>
        <h1 className="text-2xl font-semibold">
          Sidan hittades inte <span className="text-muted-foreground">/</span>{" "}
          <span lang="en">Page not found</span>
        </h1>
        <div className="flex gap-3">
          <Link className="rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground" href="/sv">
            Till startsidan
          </Link>
          <Link lang="en" className="rounded-lg border px-5 py-3 font-medium" href="/en">
            Go to home page
          </Link>
        </div>
      </body>
    </html>
  );
}

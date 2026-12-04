import Image from "next/image";
import { Globe, Mail } from "lucide-react";
import { LinkedInIcon } from "@/components/icons/linkedin";
import { team } from "@/data/team";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { SectionHeading } from "./section-heading";

const linkClass =
  "flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

export function Team({ locale, dict }: { locale: Locale; dict: Dictionary["home"]["team"] }) {
  return (
    <section id="team" aria-labelledby="team-title" className="scroll-mt-16 border-t py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading id="team-title" eyebrow={dict.eyebrow} title={dict.title} />

        <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {team.map((member, i) => (
            <li key={`${member.name}-${i}`} className="reveal flex items-center gap-5">
              <Image
                src={member.image}
                alt=""
                width={80}
                height={80}
                unoptimized={member.image.endsWith(".svg")}
                className="size-20 shrink-0 rounded-full bg-muted object-cover"
              />
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-semibold">{member.name}</h3>
                <p className="text-sm text-muted-foreground">{member.role[locale]}</p>
                <div className="-ml-2.5 flex">
                  <a
                    href={member.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={dict.linkedin.replace("{name}", member.name)}
                    className={linkClass}
                  >
                    <LinkedInIcon className="size-5" />
                  </a>
                  <a
                    href={`mailto:${member.email}`}
                    aria-label={dict.email.replace("{name}", member.name)}
                    className={linkClass}
                  >
                    <Mail aria-hidden="true" className="size-5" />
                  </a>
                  {member.website && (
                    <a
                      href={member.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={dict.website.replace("{name}", member.name)}
                      className={linkClass}
                    >
                      <Globe aria-hidden="true" className="size-5" />
                    </a>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

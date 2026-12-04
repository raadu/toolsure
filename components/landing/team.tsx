import Image from "next/image";
import { Mail } from "lucide-react";
import { LinkedInIcon } from "@/components/icons/linkedin";
import { team } from "@/data/team";
import type { Dictionary } from "@/i18n/dictionaries";
import { SectionHeading } from "./section-heading";

const linkClass =
  "flex size-11 items-center justify-center rounded-full border bg-background text-muted-foreground transition-colors outline-none hover:border-primary hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50";

export function Team({ dict }: { dict: Dictionary["home"]["team"] }) {
  return (
    <section id="team" aria-labelledby="team-title" className="py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading id="team-title" eyebrow={dict.eyebrow} title={dict.title} />

        <ul className="mx-auto mt-14 grid max-w-3xl gap-6 sm:grid-cols-2">
          {team.map((member, i) => (
            <li key={`${member.name}-${i}`} className="reveal flex flex-col items-center rounded-2xl border bg-card p-8 text-center">
              <Image
                src={member.image}
                alt=""
                width={144}
                height={144}
                unoptimized={member.image.endsWith(".svg")}
                className="size-36 rounded-full object-cover ring-4 ring-accent"
              />
              <h3 className="mt-6 text-xl font-semibold">{member.name}</h3>
              <div className="mt-5 flex gap-3">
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
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

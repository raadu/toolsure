"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The "Try it for free" button. Hidden on the free trial itself, where it would only reload the page. */
export function HeaderCta({ href, label }: { href: string; label: string }) {
  const pathname = usePathname();
  if (pathname === href || pathname.startsWith(`${href}/`)) return null;

  return (
    <Link href={href} className={cn(buttonVariants(), "h-10 border-cta-border bg-cta font-semibold text-cta-foreground hover:bg-cta-hover max-[360px]:hidden")}>
      {label}
    </Link>
  );
}

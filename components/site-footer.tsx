import { Info, Lock } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";

export function SiteFooter({ dict }: { dict: Dictionary }) {
  return (
    <footer className="mt-auto border-t bg-muted/40 print:hidden">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
        <p className="flex gap-2">
          <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {dict.footer.privacy}
        </p>
        <p className="flex gap-2">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {dict.footer.disclaimer}
        </p>
      </div>
    </footer>
  );
}

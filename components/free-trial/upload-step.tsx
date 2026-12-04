"use client";

import { useRef, useState } from "react";
import { ArrowRight, CircleAlert, Download, FileText, Info, Loader2, ShieldCheck, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";
import { PdfError, type PdfErrorCode, readPdfFile } from "@/lib/parse/pdf";
import { cn } from "@/lib/utils";

export type LoadedDoc = { fileName: string; fileSize: number; pageCount: number; text: string };

type Status = { kind: "idle" } | { kind: "reading"; name: string } | { kind: "error"; code: PdfErrorCode };

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function UploadStep({
  doc,
  hiddenCount,
  onLoaded,
  onClear,
  onNext,
}: {
  doc: LoadedDoc | null;
  hiddenCount: number;
  onLoaded: (doc: LoadedDoc) => void;
  onClear: () => void;
  onNext: () => void;
}) {
  const { dict, locale } = useI18n();
  const t = dict.freeTrial.upload;
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setStatus({ kind: "reading", name: file.name });
    try {
      const { text, pageCount } = await readPdfFile(file);
      onLoaded({ fileName: file.name, fileSize: file.size, pageCount, text });
      setStatus({ kind: "idle" });
    } catch (err) {
      setStatus({ kind: "error", code: err instanceof PdfError ? err.code : "unreadable" });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const reading = status.kind === "reading";
  const samplePdf = `/samples/kvarnbacken-tech-policy-${locale}.pdf`;

  return (
    <div className="flex flex-col gap-6">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {doc && !reading ? (
        <FileCard doc={doc} hiddenCount={hiddenCount} onRemove={onClear} />
      ) : (
        <button
          type="button"
          disabled={reading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "group flex min-h-56 w-full flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors outline-none",
            "focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-ring/40",
            dragging
              ? "dark-hover border-brand bg-brand"
              : "border-input bg-card enabled:hover:border-brand enabled:hover:bg-brand",
            reading && "cursor-wait opacity-80",
          )}
        >
          <span className="flex size-14 items-center justify-center rounded-xl bg-brand text-brand-foreground transition group-enabled:group-hover:-translate-y-0.5 group-enabled:group-hover:bg-cta group-enabled:group-hover:text-brand group-[.dark-hover]:bg-cta group-[.dark-hover]:text-brand">
            {reading ? (
              <Loader2 aria-hidden="true" className="size-8 motion-safe:animate-spin" />
            ) : (
              <Upload aria-hidden="true" className="size-8" />
            )}
          </span>
          <span className="flex flex-col gap-1">
            <span className="font-heading text-xl font-semibold text-balance transition-colors group-enabled:group-hover:text-brand-foreground group-[.dark-hover]:text-brand-foreground sm:text-2xl">
              {dragging ? t.dropActive : t.dropTitle}
            </span>
            <span className="text-lg text-pretty text-muted-foreground transition-colors group-enabled:group-hover:text-brand-foreground/85 group-[.dark-hover]:text-brand-foreground/85">
              {t.dropText}
            </span>
          </span>
          <span className="text-sm text-muted-foreground transition-colors group-enabled:group-hover:text-brand-foreground/75 group-[.dark-hover]:text-brand-foreground/75">
            {reading ? fmt(t.reading, { name: status.name }) : t.dropHint}
          </span>
        </button>
      )}

      {/* Announces progress and results to screen readers. */}
      <p aria-live="polite" className="sr-only">
        {reading
          ? fmt(t.reading, { name: status.name })
          : doc
            ? hiddenCount > 0
              ? fmt(t.ready, { count: hiddenCount })
              : t.readyNone
            : ""}
      </p>

      {status.kind === "error" && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          {t.errors[status.code]}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <Button size="lg" variant="brand" className="w-full sm:w-auto sm:self-start" disabled={!doc || reading} onClick={onNext}>
          {t.next}
          <ArrowRight aria-hidden="true" data-icon="inline-end" />
        </Button>
        <p className="flex max-w-2xl gap-2 text-muted-foreground">
          <Info aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
          {t.nextInfo}
        </p>
      </div>

      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-5 text-sm text-muted-foreground">
        {t.sample}
        <a
          href={samplePdf}
          download
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Download aria-hidden="true" className="size-4" />
          {t.sampleLink}
        </a>
      </p>
    </div>
  );
}

function FileCard({ doc, hiddenCount, onRemove }: { doc: LoadedDoc; hiddenCount: number; onRemove: () => void }) {
  const { dict } = useI18n();
  const t = dict.freeTrial.upload;
  return (
    <div className="flex items-start gap-4 rounded-xl border bg-card p-5">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
        <FileText aria-hidden="true" className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{doc.fileName}</p>
        <p className="text-sm text-muted-foreground">
          {fmt(t.pages, { count: doc.pageCount })} · {formatSize(doc.fileSize)}
        </p>
        <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-risk-low">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
          {hiddenCount > 0 ? fmt(t.ready, { count: hiddenCount }) : t.readyNone}
        </p>
      </div>
      <Button variant="ghost" size="icon" onClick={onRemove} aria-label={fmt(t.remove, { name: doc.fileName })}>
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}

/**
 * Reads the text of a PDF with pdf.js (through `unpdf`). Runs entirely in the
 * browser: the file is never uploaded anywhere.
 */

export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export type PdfErrorCode = "not-pdf" | "too-large" | "no-text" | "password" | "unreadable";

export class PdfError extends Error {
  constructor(public code: PdfErrorCode) {
    super(code);
    this.name = "PdfError";
  }
}

export type PdfText = { text: string; pageCount: number };

const hasPdfHeader = (bytes: Uint8Array) =>
  // "%PDF-"
  bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;

type TextItemLike = { str?: string; hasEOL?: boolean };

/** Joins pdf.js text items, keeping line breaks so paragraphs survive. */
export function joinTextItems(items: TextItemLike[]): string {
  let out = "";
  for (const item of items) {
    if (typeof item.str !== "string") continue;
    out += item.str;
    if (item.hasEOL) out += "\n";
  }
  return (
    out
      .replace(/[ \t\u00a0]+\n/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      // Re-join lines the PDF wrapped mid-sentence: "AI-\nverktyg" -> "AI-verktyg",
      // "system\nfor clients" -> "system for clients". Real breaks (after a full stop,
      // before a heading, bullet or capital letter) are kept.
      .replace(/(?<=\p{L})-\n(?=\p{Ll})/gu, "-")
      .replace(/(?<=[^\s.:!?])\n(?=\p{Ll})/gu, " ")
      .trim()
  );
}

/** Extracts the text from PDF bytes. */
export async function extractPdfText(bytes: Uint8Array): Promise<PdfText> {
  if (!hasPdfHeader(bytes)) throw new PdfError("not-pdf");

  // Loaded on demand so the PDF library is not part of the normal page bundle.
  const { getDocumentProxy } = await import("unpdf");

  let pdf;
  try {
    pdf = await getDocumentProxy(bytes);
  } catch (err) {
    const name = (err as { name?: string })?.name;
    throw new PdfError(name === "PasswordException" ? "password" : "unreadable");
  }

  try {
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(joinTextItems(content.items as TextItemLike[]));
    }
    const text = pages.filter(Boolean).join("\n\n");

    // Scanned documents have (almost) no text layer.
    if (text.replace(/\s/g, "").length < 20 * pdf.numPages) throw new PdfError("no-text");
    return { text, pageCount: pdf.numPages };
  } finally {
    // Free fonts and page data held by pdf.js.
    void pdf.cleanup();
  }
}

/** Validates a chosen file and extracts its text. */
export async function readPdfFile(file: File): Promise<PdfText> {
  const looksLikePdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!looksLikePdf) throw new PdfError("not-pdf");
  if (file.size > MAX_PDF_BYTES) throw new PdfError("too-large");
  // Copy the bytes: pdf.js may transfer (detach) the buffer it is given.
  return extractPdfText(new Uint8Array(await file.arrayBuffer()));
}

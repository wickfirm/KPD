// ─────────────────────────────────────────────────────────────────────────────
// A CV sent with the Contact page's job inquiry. The form uploads the file
// first (src/app/api/contact/attachment/route.ts) and keeps the site's own
// address of it in the submission's details, so the team opens the CV from the
// notification email and the Messages screen without signing in. That address
// (src/app/api/contact/cv/[...file]/route.ts) streams the file from the
// bucket: the file's public address is never built, and nobody can guess
// another visitor's — each address carries a UUID, as the public address did.
// The media library never lists the folder (isAttachmentObject).
// ─────────────────────────────────────────────────────────────────────────────

import { CV_FOLDER } from "./attachments";

export type CvExtension = "pdf" | "doc" | "docx";

/// The type a stored CV is sent as: by its extension, never by what a browser called the file.
export const cvTypes: Record<CvExtension, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/// Where a stored CV is opened from: the site's own address.
export const CV_LINK_PATH = "/api/contact/cv/";

const DATE = "\\d{4}-\\d{2}-\\d{2}";
const UUID = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";
const FILE = `(${DATE}/${UUID}\\.(?:pdf|doc|docx))`;
const KEY = new RegExp(`^${CV_FOLDER}/${FILE}$`);
const LINK = new RegExp(`^${CV_LINK_PATH}${FILE}(?:\\?name=(.*))?$`);

function isCvExtension(value: string): value is CvExtension {
  return value === "pdf" || value === "doc" || value === "docx";
}

/// A CV's place in the bucket — "cv/2026-12-15/<uuid>.pdf" — or null for a name
/// without a CV's extension. The visitor's own file name is not part of it.
export function cvObjectKey(fileName: string, now = new Date()): string | null {
  const extension = fileName.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1] ?? "";
  if (!isCvExtension(extension)) return null;
  return `${CV_FOLDER}/${now.toISOString().slice(0, 10)}/${crypto.randomUUID()}.${extension}`;
}

/// The type a stored CV is sent as.
export function cvTypeOf(key: string): string {
  return cvTypes[key.slice(key.lastIndexOf(".") + 1) as CvExtension];
}

/// The site's address of a stored CV, as a submission's detail keeps it:
/// "/api/contact/cv/2026-12-15/<uuid>.pdf?name=<the visitor's file name>".
export function cvLink(key: string, fileName: string): string {
  if (!KEY.test(key)) throw new Error(`Not a stored CV: ${key}`);
  return `${CV_LINK_PATH}${key.slice(CV_FOLDER.length + 1)}?name=${encodeURIComponent(fileName)}`;
}

/// The stored CV behind such an address — its key and the name to save it
/// under — or null for anything else: a page, a web address, another folder, a
/// malformed address.
export function cvFromLink(link: string): { key: string; fileName: string } | null {
  const match = LINK.exec(link);
  if (!match) return null;
  try {
    return { key: `${CV_FOLDER}/${match[1]}`, fileName: decodeURIComponent(match[2] ?? "") };
  } catch {
    return null;
  }
}

/// What a stored CV is saved under: the visitor's own file name, holding only
/// what a header takes safely. The extension is always the stored file's.
export function cvDownloadName(fileName: string, key: string): string {
  const base = fileName
    .normalize("NFKD")
    .replace(/\.[A-Za-z0-9]{1,8}$/, "")
    .replace(/[^\w .()-]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[. _]+/, "")
    .slice(0, 120)
    .replace(/[. _]+$/, "");
  return `${base || "CV"}.${key.slice(key.lastIndexOf(".") + 1)}`;
}

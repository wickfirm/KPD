// ─────────────────────────────────────────────────────────────────────────────
// Files a visitor sends with a form. The broker registration (/brokers) uploads
// ten company documents — licences, passports, visas, Emirates IDs, bank
// details — into the site's one R2 bucket, and that bucket is public. So each
// file gets an address nobody can guess, the address is never published, and
// the Messages screen streams the file to a signed-in CMS user
// (src/app/api/admin/submission-attachment/route.ts). The media library never
// lists the folder.
//
// A submission keeps each file as one detail whose value is "attachment:<key>",
// so no table needs a column (src/lib/submissions.ts). A CV (the job inquiry)
// is kept in a folder of its own (CV_FOLDER, src/lib/cv.ts).
// ─────────────────────────────────────────────────────────────────────────────

export type DocumentType = "pdf" | "jpg" | "png";

/// The folder of the bucket that holds visitors' files.
export const ATTACHMENT_FOLDER = "brokers";
/// The folder of the bucket that holds a CV sent with a job inquiry (src/lib/cv.ts).
export const CV_FOLDER = "cv";
/// The bucket key of an uploaded file, as a submission's detail holds it.
export const ATTACHMENT_PREFIX = "attachment:";
/// Vercel refuses any request body over 4.5 MB before a route runs.
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;
/// The most details one submission keeps (sanitizeDetails), so also the most files.
export const MAX_DOCUMENTS = 40;
/// The uploads of the form's "additional documents" field (18 Dec 2026): any
/// two files a broker sends besides the listed documents, such as a signed
/// agreement.
export const MAX_EXTRA_DOCUMENTS = 2;
/// The most lines the documents list may have: the listed documents are
/// numbered from 1 upwards and the additional documents from the top downwards,
/// so a file of one kind never takes the place of a file of the other.
export const MAX_LISTED_DOCUMENTS = MAX_DOCUMENTS - MAX_EXTRA_DOCUMENTS;

const GROUP = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const KEY = /^brokers\/\d{4}\/\d{2}\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\/(?:[1-9]|[1-3]\d|40)\.(pdf|jpg|png)$/;

/// The number an additional document is stored under: the first at 40, the
/// second at 39. Null for anything that is not one of the field's uploads.
export function extraDocumentIndex(number: number): number | null {
  if (!Number.isInteger(number) || number < 1 || number > MAX_EXTRA_DOCUMENTS) return null;
  return MAX_DOCUMENTS + 1 - number;
}

/// A file a visitor sent: kept out of the media library.
export function isAttachmentObject(key: string): boolean {
  return [ATTACHMENT_FOLDER, CV_FOLDER].some((folder) => key.startsWith(`${folder}/`));
}

/// "brokers/2026/12/<group>/3.pdf". One registration's files sit together in
/// one folder (the `group` a page view is given), in the order of its documents,
/// so a second attempt at the same form overwrites the first attempt's files
/// instead of leaving copies. Null for anything that is not a well-formed key.
export function attachmentObjectKey(group: string, index: number, type: DocumentType, now = new Date()): string | null {
  if (!GROUP.test(group) || !Number.isInteger(index) || index < 1 || index > MAX_DOCUMENTS) return null;
  if (type !== "pdf" && type !== "jpg" && type !== "png") return null;
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${ATTACHMENT_FOLDER}/${now.getUTCFullYear()}/${month}/${group}/${index}.${type}`;
}

export function attachmentRef(key: string): string {
  return `${ATTACHMENT_PREFIX}${key}`;
}

/// The stored key behind a detail's value, or null for anything else: a text
/// answer, a CV's web address, a malformed reference.
export function attachmentKey(value: string): string | null {
  if (!value.startsWith(ATTACHMENT_PREFIX)) return null;
  const key = value.slice(ATTACHMENT_PREFIX.length);
  return KEY.test(key) ? key : null;
}

export const documentTypes: Record<DocumentType, { contentType: string; label: string }> = {
  pdf: { contentType: "application/pdf", label: "PDF" },
  jpg: { contentType: "image/jpeg", label: "JPG" },
  png: { contentType: "image/png", label: "PNG" },
};

export function documentTypeOf(key: string): DocumentType {
  return key.slice(key.lastIndexOf(".") + 1) as DocumentType;
}

/// What a file is, from its first bytes, whatever the browser called it.
export function sniffDocumentType(bytes: Uint8Array): DocumentType | null {
  const startsWith = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
  if (startsWith(0x25, 0x50, 0x44, 0x46, 0x2d)) return "pdf";
  if (startsWith(0xff, 0xd8, 0xff)) return "jpg";
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  return null;
}

/// A name for a download that carries nothing a header could be broken with.
/// The extension always follows the stored file, never the name.
export function safeDownloadName(name: string, key: string): string {
  const base = name.normalize("NFKD").replace(/[^\w .()-]+/g, "").replace(/\s+/g, " ").trim().replace(/^[. ]+/, "").slice(0, 120).replace(/[. ]+$/, "");
  return `${base || "document"}.${documentTypeOf(key)}`;
}

/// Whether an uploaded file may be stored: a PDF, JPG or PNG (by its first
/// bytes, whatever it was called) of at most 4 MB. The page checks the same
/// limits before uploading, in the visitor's language; these refusals are the backstop.
export function readDocument(fileName: string, size: number, bytes: Uint8Array): { type: DocumentType } | { error: string } {
  if (size <= 0) return { error: "No file was received." };
  if (size > MAX_DOCUMENT_BYTES) return { error: "The file is too large (4 MB maximum)." };
  const type = sniffDocumentType(bytes);
  if (!type) return { error: `Only PDF, JPG and PNG files are accepted (${fileName.slice(0, 80)}).` };
  return { type };
}

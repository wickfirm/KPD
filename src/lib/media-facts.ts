// ─────────────────────────────────────────────────────────────────────────────
// What an editor is told about the size of a picture or a video (23 Dec 2026):
// the weight from which a file is heavy for a web page, and the words. The
// pixel size is read in the editor's browser (src/lib/media-pixels.ts) and the
// weight through /api/admin/media-facts; the rules live here, where they are
// tested.
// ─────────────────────────────────────────────────────────────────────────────

export type MediaKind = "picture" | "video";

/// The weight from which a file is heavy for a web page: every visitor downloads it.
/// Counted as the weight is written (1 MB = 1024 × 1024 bytes, as a file manager
/// shows it), so a file the editor reads as "1.4 MB" is never called heavy.
export const heavyPictureBytes = 1_572_864;
export const heavyVideoBytes = 15_728_640;

/// The width from which a picture is larger than a full-screen place needs
/// (a screen is seldom wider than 2560 px).
export const oversizedPictureWidth = 4000;

/// The most files one request asks the weight of.
export const MAX_FACT_URLS = 200;

export function formatWeight(bytes: number | null | undefined): string {
  if (!knownWeight(bytes)) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const megabytes = bytes / 1024 / 1024;
  return `${megabytes.toFixed(megabytes < 10 ? 1 : 0)} MB`;
}

export function knownWeight(bytes: unknown): bytes is number {
  return typeof bytes === "number" && Number.isFinite(bytes) && bytes > 0;
}

export function formatPixels(width: number | null | undefined, height: number | null | undefined): string {
  return width && height ? `${width} × ${height} px` : "";
}

/// How a picture is shown. A logo stands small whatever the screen, so what is said
/// of a large one is its own.
export type MediaUse = "picture" | "logo";

/// What to tell an editor about a file, in plain words; "" when there is nothing to say.
export function mediaNote(kind: MediaKind, bytes: number | null | undefined, width?: number | null, use: MediaUse = "picture"): string {
  const notes: string[] = [];
  if (knownWeight(bytes)) {
    const limit = kind === "picture" ? heavyPictureBytes : heavyVideoBytes;
    if (bytes > 2 * limit) notes.push(`very heavy for a web page (${formatWeight(bytes)}): every visitor downloads it, so make it smaller`);
    else if (bytes > limit) notes.push(`heavy for a web page: every visitor downloads it, so make it smaller if you can`);
  }
  if (kind === "picture" && width && width > oversizedPictureWidth) {
    notes.push(use === "logo" ? `very large for a logo (${width} px wide): a logo needs no more than about 1000 px` : `very large (${width} px wide): 2000 to 2500 px is enough for a full-screen picture`);
  }
  return notes.join("; ");
}

/// What an editor's box says of a file the editor has just chosen (23 Dec 2026): its weight,
/// its size in pixels where the browser could read it, and a word when it is heavy.
export function describeFile(bytes: number, kind: MediaKind, width?: number | null, height?: number | null, use: MediaUse = "picture"): string {
  const parts = [formatWeight(bytes), formatPixels(width, height)].filter(Boolean);
  const note = mediaNote(kind, bytes, width, use);
  return `${parts.join(", ") || "File chosen"}.${note ? ` ${note.charAt(0).toUpperCase()}${note.slice(1)}.` : ""}`;
}

/// The one host whose files' weight is read for the editor: the picture bucket's.
export function mediaFactsHost(publicUrl: (key: string) => string): string {
  try {
    return new URL(publicUrl("x")).hostname;
  } catch {
    return "";
  }
}

/// Whether an address may be asked about: a file of the bucket, over https, or a page of
/// this site (the designed pictures the site serves itself); nothing else.
export function isMediaFactsUrl(url: unknown, host: string): url is string {
  if (typeof url !== "string" || !url || url.length > 2000) return false;
  if (url.startsWith("/")) return !url.startsWith("//") && !url.startsWith("/\\");
  if (!host) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === host && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

/// The addresses a request may ask about, each once, within the limit.
export function mediaFactsUrls(body: unknown, host: string): string[] {
  const list = (body as { urls?: unknown } | null)?.urls;
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((url): url is string => isMediaFactsUrl(url, host)))].slice(0, MAX_FACT_URLS);
}

/// Where a request reads a file of an address from: a file of the bucket as it is, and a
/// page of this site on the site itself (`origin`). Null for what it may not read.
export function mediaFactsTarget(url: string, origin: string): string | null {
  if (!url.startsWith("/")) return url;
  try {
    const site = new URL(origin);
    const resolved = new URL(url, site);
    return resolved.origin === site.origin ? resolved.href : null;
  } catch {
    return null;
  }
}

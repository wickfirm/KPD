import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const store = vi.fn();
const read = vi.fn();
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/r2", () => ({
  r2Upload: (...args: unknown[]) => store(...args),
  r2GetObject: (...args: unknown[]) => read(...args),
}));
const actor = vi.fn();
vi.mock("@/lib/auth", () => ({ getActor: () => actor() }));

const {
  attachmentKey,
  attachmentObjectKey,
  attachmentRef,
  isAttachmentObject,
  readDocument,
  safeDownloadName,
  sniffDocumentType,
} = await import("./attachments");
const { POST: uploadDocument } = await import("@/app/api/brokers/document/route");
const { GET: downloadAttachment } = await import("@/app/api/admin/submission-attachment/route");

const GROUP = "3f2a9c1e-5b7d-4e8f-9a0b-1c2d3e4f5a6b";
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const KEY = `brokers/2026/12/${GROUP}/3.pdf`;

afterEach(() => {
  store.mockReset();
  read.mockReset();
  actor.mockReset();
});

describe("a file a visitor sent", () => {
  it("is told by its first bytes, whatever the browser called it", () => {
    expect(sniffDocumentType(PDF)).toBe("pdf");
    expect(sniffDocumentType(JPG)).toBe("jpg");
    expect(sniffDocumentType(PNG)).toBe("png");
    expect(sniffDocumentType(new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c]))).toBeNull();
    expect(sniffDocumentType(new Uint8Array())).toBeNull();
  });

  it("is accepted only as a PDF, JPG or PNG of at most 4 MB", () => {
    expect(readDocument("a.pdf", PDF.length, PDF)).toEqual({ type: "pdf" });
    expect(readDocument("a.pdf", 4 * 1024 * 1024, PDF)).toEqual({ type: "pdf" });
    expect(readDocument("a.pdf", 4 * 1024 * 1024 + 1, PDF)).toEqual({ error: "The file is too large (4 MB maximum)." });
    expect(readDocument("a.pdf", 0, new Uint8Array())).toEqual({ error: "No file was received." });
    // Renaming an HTML page to .pdf does not make it a PDF.
    expect(readDocument("page.pdf", 9, new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e, 0x00, 0x00, 0x00]))).toEqual({ error: "Only PDF, JPG and PNG files are accepted (page.pdf)." });
  });

  it("gets an address nobody can guess, one folder per registration", () => {
    const now = new Date("2026-12-13T10:00:00Z");
    expect(attachmentObjectKey(GROUP, 3, "pdf", now)).toBe(KEY);
    expect(attachmentObjectKey(GROUP, 10, "png", new Date("2027-01-05T00:30:00Z"))).toBe(`brokers/2027/01/${GROUP}/10.png`);
    // No folder, number or type outside the pattern: nothing else in the bucket can be written over.
    expect(attachmentObjectKey("", 1, "pdf", now)).toBeNull();
    expect(attachmentObjectKey("../../cms", 1, "pdf", now)).toBeNull();
    expect(attachmentObjectKey(GROUP.toUpperCase(), 1, "pdf", now)).toBeNull();
    expect(attachmentObjectKey(GROUP, 0, "pdf", now)).toBeNull();
    expect(attachmentObjectKey(GROUP, 41, "pdf", now)).toBeNull();
    expect(attachmentObjectKey(GROUP, 1.5, "pdf", now)).toBeNull();
    expect(attachmentObjectKey(GROUP, 1, "html" as never, now)).toBeNull();
  });

  it("is kept in a submission as a reference, and read back only from a well-formed one", () => {
    expect(attachmentRef(KEY)).toBe(`attachment:${KEY}`);
    expect(attachmentKey(`attachment:${KEY}`)).toBe(KEY);
    expect(attachmentKey(`attachment:brokers/2026/12/${GROUP}/1.jpg`)).toBe(`brokers/2026/12/${GROUP}/1.jpg`);
    expect(attachmentKey(`attachment:brokers/2026/12/${GROUP}/40.png`)).toBe(`brokers/2026/12/${GROUP}/40.png`);
    // A text answer, a CV's web address, a malformed reference, another folder: none is a stored file.
    expect(attachmentKey("+971 50 123 4567")).toBeNull();
    expect(attachmentKey("https://assets.kpd.ae/cms/2026/12/a.pdf")).toBeNull();
    expect(attachmentKey("attachment:cms/2026/12/a.pdf")).toBeNull();
    expect(attachmentKey("attachment:brokers/2026/12/not-a-group/1.pdf")).toBeNull();
    expect(attachmentKey(`attachment:brokers/2026/12/${GROUP}/41.pdf`)).toBeNull();
    expect(attachmentKey(`attachment:${KEY}/../x`)).toBeNull();
    expect(attachmentKey(`attachment:${KEY}.exe`)).toBeNull();
    expect(attachmentKey("attachment:")).toBeNull();
  });

  it("keeps the folders of visitors' files out of the media library", () => {
    expect(isAttachmentObject(KEY)).toBe(true);
    expect(isAttachmentObject("brokers/")).toBe(true);
    expect(isAttachmentObject("cv/2026-12-15/3f2a9c1e-5b7d-4e8f-9a0b-1c2d3e4f5a6b.pdf")).toBe(true);
    expect(isAttachmentObject("cms/2026/12/a.pdf")).toBe(false);
    expect(isAttachmentObject("brokership/a.pdf")).toBe(false);
    expect(isAttachmentObject("cvs/a.pdf")).toBe(false);
  });

  it("is downloaded under a name a header cannot be broken with, and always with the stored file's extension", () => {
    expect(safeDownloadName("Trade License / Commercial License", KEY)).toBe("Trade License Commercial License.pdf");
    expect(safeDownloadName("RERA Broker Card of the authorized signatory", KEY)).toBe("RERA Broker Card of the authorized signatory.pdf");
    // Quotes, separators, path parts and line breaks cannot travel in the name.
    const hostile = safeDownloadName('../../etc/passwd\r\nSet-Cookie: a=b"; filename="x.exe', KEY);
    expect(hostile).toMatch(/^[\w ().-]+\.pdf$/);
    expect(hostile).not.toMatch(/["'\/\\:;=\r\n]/);
    expect(safeDownloadName(".hidden", KEY)).toBe("hidden.pdf");
    expect(safeDownloadName("", KEY)).toBe("document.pdf");
    expect(safeDownloadName("パスポート", KEY)).toBe("document.pdf");
    expect(safeDownloadName("x".repeat(300), KEY)).toHaveLength(120 + ".pdf".length);
  });
});

/// The upload as the Brokers page's form sends it: one file, the page's folder, the document's number.
function uploadRequest(file: Blob | null, fields: Record<string, string> = {}) {
  const form = new FormData();
  if (file) form.append("file", file);
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  return new NextRequest("https://kpd.ae/api/brokers/document", { method: "POST", body: form });
}

describe("the document upload", () => {
  it("stores the file where nobody can guess it, uncached, and returns only its reference", async () => {
    store.mockResolvedValue({ key: KEY, url: `https://assets.kpd.ae/${KEY}` });
    const response = await uploadDocument(uploadRequest(new File([PDF], "Trade License.pdf", { type: "application/pdf" }), { group: GROUP, index: "3" }));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ref: `attachment:${KEY}` });
    expect(store).toHaveBeenCalledTimes(1);
    const [key, body, contentType, options] = store.mock.calls[0] as [string, Uint8Array, string, { cacheControl: string }];
    expect(key).toMatch(/^brokers\/\d{4}\/\d{2}\/3f2a9c1e-5b7d-4e8f-9a0b-1c2d3e4f5a6b\/3\.pdf$/);
    // The visitor's own file name is not part of the address.
    expect(key).not.toContain("Trade");
    expect(body).toEqual(PDF);
    expect(contentType).toBe("application/pdf");
    expect(options).toEqual({ cacheControl: "no-store" });
  });

  it("serves a JPEG or PNG under its own type", async () => {
    store.mockResolvedValue({ key: "", url: "" });
    await uploadDocument(uploadRequest(new File([PNG], "1", { type: "" }), { group: GROUP, index: "1" }));
    expect(store.mock.calls[0].slice(0, 3)).toEqual([expect.stringMatching(/\/1\.png$/), PNG, "image/png"]);
    await uploadDocument(uploadRequest(new File([JPG], "1"), { group: GROUP, index: "2" }));
    expect(store.mock.calls[1].slice(0, 3)).toEqual([expect.stringMatching(/\/2\.jpg$/), JPG, "image/jpeg"]);
  });

  it("refuses what it will not store, and stores nothing then", async () => {
    // An HTML page renamed to .pdf.
    const fake = new File([new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e])], "license.pdf", { type: "application/pdf" });
    expect((await uploadDocument(uploadRequest(fake, { group: GROUP, index: "1" }))).status).toBe(400);
    // Too large is answered before the file is read.
    const big = new File([new Uint8Array(4 * 1024 * 1024 + 1)], "big.pdf");
    expect((await uploadDocument(uploadRequest(big, { group: GROUP, index: "1" }))).status).toBe(413);
    expect((await uploadDocument(uploadRequest(new File([PDF], "a.pdf"), { group: "not-a-group", index: "1" }))).status).toBe(400);
    expect((await uploadDocument(uploadRequest(new File([PDF], "a.pdf"), { group: GROUP }))).status).toBe(400);
    expect((await uploadDocument(uploadRequest(new File([PDF], "a.pdf"), { group: GROUP, index: "41" }))).status).toBe(400);
    expect((await uploadDocument(uploadRequest(null, { group: GROUP, index: "1" }))).status).toBe(400);
    expect(store).not.toHaveBeenCalled();
  });

  it("says so when the file cannot be stored, and gives out no reference", async () => {
    store.mockRejectedValue(new Error("R2 is not configured"));
    const response = await uploadDocument(uploadRequest(new File([PDF], "a.pdf"), { group: GROUP, index: "1" }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "The file could not be stored right now. Please try again shortly." });
  });
});

const download = (query: string) => new NextRequest(`https://kpd.ae/api/admin/submission-attachment${query}`);
const session = (role: string) => actor.mockResolvedValue({ user: { role } });

describe("opening a stored file", () => {
  it("is for signed-in CMS users only, and only for the roles that may read messages", async () => {
    session("ADMIN");
    read.mockResolvedValue({ body: PDF, contentType: "application/pdf" });
    expect((await downloadAttachment(download(`?ref=attachment%3A${encodeURIComponent(KEY)}`))).status).toBe(200);
    for (const role of ["EDITOR", "VIEWER"]) {
      session(role);
      expect((await downloadAttachment(download(`?ref=attachment%3A${encodeURIComponent(KEY)}`))).status).toBe(200);
    }
    // A Contributor cannot open the Messages screen, so not its files either.
    session("CONTRIBUTOR");
    expect((await downloadAttachment(download(`?ref=attachment%3A${encodeURIComponent(KEY)}`))).status).toBe(403);
    actor.mockResolvedValue(null);
    expect((await downloadAttachment(download(`?ref=attachment%3A${encodeURIComponent(KEY)}`))).status).toBe(401);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it("sends the file itself, as a download that is never cached", async () => {
    session("ADMIN");
    read.mockResolvedValue({ body: PDF, contentType: "application/pdf" });
    const response = await downloadAttachment(download(`?ref=attachment%3A${encodeURIComponent(KEY)}&name=${encodeURIComponent("Trade License / Commercial License")}`));
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="Trade License Commercial License.pdf"');
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PDF);
    expect(read).toHaveBeenCalledWith(KEY);
  });

  it("reads nothing that is not a stored file", async () => {
    session("ADMIN");
    for (const ref of [`https://assets.kpd.ae/${KEY}`, "attachment:cms/2026/12/x.pdf", "attachment:brokers/2026/12/x/1.pdf", "", "../../etc/passwd"]) {
      expect((await downloadAttachment(download(`?ref=${encodeURIComponent(ref)}`))).status).toBe(404);
    }
    expect((await downloadAttachment(download(""))).status).toBe(404);
    expect(read).not.toHaveBeenCalled();
  });

  it("answers 503 when the file cannot be read", async () => {
    session("ADMIN");
    read.mockRejectedValue(new Error("NoSuchKey"));
    expect((await downloadAttachment(download(`?ref=attachment%3A${encodeURIComponent(KEY)}`))).status).toBe(503);
  });
});

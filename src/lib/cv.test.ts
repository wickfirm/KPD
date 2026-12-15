import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/// In-memory stand-in for the bucket: what src/lib/r2.ts stores, with the type
/// and caching it asks for, how many objects were read back, and a way to make
/// a read fail.
const storage = vi.hoisted(() => ({
  objects: new Map<string, { body: Uint8Array; contentType?: string; cacheControl?: string }>(),
  reads: 0,
  failure: null as string | null,
}));
const rows = vi.hoisted(() => [] as Record<string, unknown>[]);

vi.mock("@aws-sdk/client-s3", () => {
  class Command { constructor(public input: Record<string, unknown>) {} }
  class PutObjectCommand extends Command {}
  class GetObjectCommand extends Command {}
  class DeleteObjectCommand extends Command {}
  class ListObjectsV2Command extends Command {}
  class CreateMultipartUploadCommand extends Command {}
  class UploadPartCommand extends Command {}
  class CompleteMultipartUploadCommand extends Command {}
  class AbortMultipartUploadCommand extends Command {}
  class S3Client {
    async send(command: Command) {
      const input = command.input as Record<string, never>;
      if (command instanceof PutObjectCommand) {
        storage.objects.set(input.Key, { body: input.Body, contentType: input.ContentType, cacheControl: input.CacheControl });
        return {};
      }
      if (command instanceof GetObjectCommand) {
        if (storage.failure) throw new Error(storage.failure);
        storage.reads += 1;
        const stored = storage.objects.get(input.Key);
        if (!stored) throw Object.assign(new Error("The specified key does not exist."), { name: "NoSuchKey" });
        return { Body: { transformToByteArray: async () => stored.body } };
      }
      throw new Error("unexpected command");
    }
  }
  return { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command, CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand };
});
vi.mock("@/lib/db", () => ({
  db: {
    contactSubmission: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: "sub_1", ...data };
        rows.push(row);
        return row;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        Object.assign(rows.find((row) => row.id === where.id) ?? {}, data);
        return {};
      },
    },
  },
}));
vi.mock("@/lib/site-contact", async (original) => ({
  ...(await original<typeof import("@/lib/site-contact")>()),
  getGlobalSettings: async () => ({ email: "team@kpd.ae", recipients: { contactCareers: "hr@kpd.ae" } }),
}));

const { NextRequest } = await import("next/server");
const { POST: uploadCv } = await import("@/app/api/contact/attachment/route");
const { GET: openCv } = await import("@/app/api/contact/cv/[...file]/route");
const { POST: submitContact } = await import("@/app/api/contact/route");
const { cvDownloadName, cvFromLink, cvLink, cvObjectKey } = await import("./cv");
const { isAttachmentObject } = await import("./attachments");

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25]);
const DOCX = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]);
const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const UUID = "bb1d1191-c447-4cef-b95b-6cebba5d1098";
const SITE = "https://www.kpd.ae";
const LINK_PATH = "/api/contact/cv/";

/// The upload as the job form sends it.
const upload = (file: Blob | null) => {
  const form = new FormData();
  if (file) form.append("file", file);
  return new NextRequest(`${SITE}/api/contact/attachment`, { method: "POST", body: form });
};
/// A request for a CV at the site's address, read as the route reads one (the path in parts, the name in the query).
const open = async (link: string) => openCv(new NextRequest(`${SITE}${link}`), { params: Promise.resolve({ file: link.split("?")[0].slice(LINK_PATH.length).split("/") }) });
const uploadPdf = async (fileName = "Priyanka_Kumawat_CV.pdf") => {
  const response = await uploadCv(upload(new File([PDF], fileName, { type: "application/pdf" })));
  expect(response.status).toBe(201);
  return (await response.json()) as { url: string; name: string };
};

beforeEach(() => {
  process.env.R2_ACCOUNT_ID = "acct";
  process.env.R2_ACCESS_KEY_ID = "id";
  process.env.R2_SECRET_ACCESS_KEY = "secret";
  process.env.R2_BUCKET = "bucket";
  process.env.R2_PUBLIC_BASE_URL = "https://pub-test.r2.dev";
  process.env.RESEND_API_KEY = "re_test";
  storage.objects.clear();
  storage.reads = 0;
  storage.failure = null;
  rows.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

describe("the address of a stored CV", () => {
  it("is built from the file's key and read back whole", () => {
    const key = `cv/2026-12-14/${UUID}.doc`;
    const link = cvLink(key, "Priyanka Kumawat – CV (final).doc");
    expect(link).toBe(`${LINK_PATH}2026-12-14/${UUID}.doc?name=${encodeURIComponent("Priyanka Kumawat – CV (final).doc")}`);
    expect(cvFromLink(link)).toEqual({ key, fileName: "Priyanka Kumawat – CV (final).doc" });
    expect(cvFromLink(cvLink(key, ""))).toEqual({ key, fileName: "" });
    // A page, a web address, another folder, another type, a broken or foreign query: none is a stored CV.
    for (const other of ["", "/contact", "https://pub-1.r2.dev/cms/2026-12-14/a.pdf", `${LINK_PATH}cms/${UUID}.pdf`, `${LINK_PATH}2026-12-14/${UUID}.exe`, `${LINK_PATH}2026-12-14/${UUID}.pdf?name=%E0%A4%A`, `${LINK_PATH}2026-12-14/${UUID}.pdf?other=x`, `${LINK_PATH}2026-12-14/${UUID}.pdf#x`]) {
      expect(cvFromLink(other), other).toBeNull();
    }
  });

  it("saves under the visitor's name, always with the stored file's extension", () => {
    const key = `cv/2026-12-14/${UUID}.docx`;
    expect(cvDownloadName("Priyanka_Kumawat_CV.docx", key)).toBe("Priyanka_Kumawat_CV.docx");
    // The name may be missing, or say another type: the stored file's is kept.
    expect(cvDownloadName("", key)).toBe("CV.docx");
    expect(cvDownloadName("photo.jpg", key)).toBe("photo.docx");
    expect(cvDownloadName("山田_履歴書.docx", key)).toBe("CV.docx");
  });

  it("gives a CV its place in the bucket by the name's extension only", () => {
    const now = new Date("2026-12-14T23:30:00Z");
    expect(cvObjectKey("CV.PDF", now)).toMatch(/^cv\/2026-12-14\/[0-9a-f-]{36}\.pdf$/);
    expect(cvObjectKey("a.doc", now)).toMatch(/\.doc$/);
    expect(cvObjectKey("a.docx", now)).toMatch(/\.docx$/);
    for (const name of ["", "a", "a.pdf.exe", "a.html", "a.jpg", "a.pdfx"]) expect(cvObjectKey(name, now), name).toBeNull();
  });
});

describe("a CV sent with a job inquiry", () => {
  it("is stored outside the media library, under an address nobody can guess, and not to be cached", async () => {
    const { url, name } = await uploadPdf();
    expect(name).toBe("Priyanka_Kumawat_CV.pdf");
    // The form is given the site's own address of the file, never the bucket's public one.
    expect(url).toMatch(new RegExp(`^${LINK_PATH}\\d{4}-\\d{2}-\\d{2}/[0-9a-f-]{36}\\.pdf\\?name=Priyanka_Kumawat_CV\\.pdf$`));
    expect(url).not.toContain("r2.dev");
    const { key, fileName } = cvFromLink(url)!;
    expect(key).toMatch(/^cv\/\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}\.pdf$/);
    expect(fileName).toBe("Priyanka_Kumawat_CV.pdf");
    expect(storage.objects.get(key)).toMatchObject({ contentType: "application/pdf", cacheControl: "no-store" });
    expect(new Uint8Array(storage.objects.get(key)!.body)).toEqual(PDF);
    expect(isAttachmentObject(key)).toBe(true);
  });

  it("takes a Word document under its own type, whatever the browser called it", async () => {
    const response = await uploadCv(upload(new File([DOCX], "CV.DOCX", { type: "" })));
    expect(response.status).toBe(201);
    const { url } = (await response.json()) as { url: string };
    const { key } = cvFromLink(url)!;
    expect(key).toMatch(/\.docx$/);
    expect(storage.objects.get(key)).toMatchObject({ contentType: DOCX_TYPE });
    const opened = await open(url);
    expect(opened.status).toBe(200);
    expect(opened.headers.get("content-type")).toBe(DOCX_TYPE);
    expect(opened.headers.get("content-disposition")).toBe('attachment; filename="CV.docx"');
    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(DOCX);
  });

  it("refuses what is not a CV, and stores nothing then", async () => {
    for (const fileName of ["photo.jpg", "page.html", "tool.exe", "cv", "cv.pdf.exe"]) {
      const response = await uploadCv(upload(new File([PDF], fileName)));
      expect(response.status, fileName).toBe(400);
      expect(await response.json(), fileName).toEqual({ error: "Only PDF, DOC and DOCX files are accepted." });
    }
    const empty = await uploadCv(upload(null));
    expect(empty.status).toBe(400);
    expect(await empty.json()).toEqual({ error: "No file was received." });
    const big = new File([new Uint8Array(4 * 1024 * 1024 + 1)], "big.pdf");
    expect((await uploadCv(upload(big))).status).toBe(413);
    expect(storage.objects.size).toBe(0);
  });

  it("says so when the file cannot be stored, and gives out no address", async () => {
    delete process.env.R2_BUCKET;
    const response = await uploadCv(upload(new File([PDF], "a.pdf")));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "The file could not be stored right now. Please try again shortly." });
  });
});

describe("the link the team is sent", () => {
  it("hands over the file without a sign-in, saved under the visitor's own name and never kept by a cache", async () => {
    const { url } = await uploadPdf();
    const response = await open(url);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="Priyanka_Kumawat_CV.pdf"');
    expect(response.headers.get("content-length")).toBe(String(PDF.length));
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toBe("sandbox");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PDF);
    expect(storage.reads).toBe(1);
  });

  it("opens nothing but a stored CV", async () => {
    await uploadPdf();
    for (const path of [
      `${LINK_PATH}cms/2026-12-14/${UUID}.pdf`,
      `${LINK_PATH}brokers/2026/12/${UUID}/1.pdf`,
      `${LINK_PATH}2026-12-14/${UUID}.exe`,
      `${LINK_PATH}2026-12-14/${UUID}.html`,
      `${LINK_PATH}2026-12-14/${UUID}.jpg`,
      `${LINK_PATH}2026-12-14/${UUID}.pdf.pdf`,
      `${LINK_PATH}2026-12-14/${UUID}`,
      `${LINK_PATH}2026-12-14/not-a-uuid.pdf`,
      `${LINK_PATH}2026/12/14/${UUID}.pdf`,
      `${LINK_PATH}2026-12-14/../${UUID}.pdf`,
      `${LINK_PATH}2026-12-14/%2e%2e/${UUID}.pdf`,
      `${LINK_PATH}`,
    ]) {
      const response = await open(path);
      expect(response.status, path).toBe(404);
    }
    expect(storage.reads).toBe(0);
  });

  it("lets nothing travel in the name that a header could be broken with", async () => {
    const { url } = await uploadPdf();
    const hostile = '../../etc/passwd\r\nSet-Cookie: a=b"; filename="x.exe';
    const response = await open(`${url.split("?")[0]}?name=${encodeURIComponent(hostile)}`);
    expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="[^"\r\n;\/\\:=]+\.pdf"$/);
    // No name, or one that cannot be written in a header: the file is still a CV.
    for (const name of ["", "山田_履歴書.pdf"]) {
      const plain = await open(`${url.split("?")[0]}?name=${encodeURIComponent(name)}`);
      expect(plain.headers.get("content-disposition")).toBe('attachment; filename="CV.pdf"');
    }
  });

  it("answers plainly when the file is gone or cannot be read", async () => {
    const link = cvLink(`cv/2026-12-14/${UUID}.pdf`, "a.pdf");
    const gone = await open(link);
    expect(gone.status).toBe(404);
    expect(await gone.text()).toBe("This CV is no longer stored.");
    storage.objects.set(`cv/2026-12-14/${UUID}.pdf`, { body: PDF });
    storage.failure = "The bucket did not answer.";
    const down = await open(link);
    expect(down.status).toBe(503);
    expect(down.headers.get("content-disposition")).toBeNull();
    expect(await down.text()).toContain("The CV could not be read just now.");
  });
});

describe("from the form to the team's inbox", () => {
  it("is a link on the site's own address, and following it opens the file", async () => {
    const mail = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify({ id: "m1" }), { status: 200 }));
    vi.stubGlobal("fetch", mail);
    const { url } = await uploadPdf();
    // What the job form posts (src/components/public/contact-inquiry.tsx).
    const linkedIn = "https://www.linkedin.com/in/priyanka-kumawat";
    const response = await submitContact(new NextRequest(`${SITE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Mr. Priyanka Kumawat", email: "k.priyanka@kasumigaseki.co.jp", phone: "+971 503303518", interest: "marketing",
        inquiryType: "Job Inquiry", recipient: "", recipientKey: "contactCareers", sourcePage: "/contact", message: "test",
        details: [{ label: "Role / department", value: "marketing" }, { label: "CV", value: url }, { label: "LinkedIn / portfolio", value: linkedIn }, { label: "Country", value: "United Arab Emirates (+971)" }],
      }),
    }));
    expect(response.status).toBe(201);
    // The submission keeps the address as the form sent it.
    expect(rows[0].details).toContainEqual({ label: "CV", value: url });
    // The team's copy links it on the site's address, under the visitor's file name.
    const sent = JSON.parse(String(mail.mock.calls[0][1].body)) as { to: string[]; html: string; text: string };
    expect(sent.to).toEqual(["hr@kpd.ae"]);
    expect(sent.html).toContain(`<a href="${SITE}${url}">Priyanka_Kumawat_CV.pdf</a>`);
    expect(sent.html).toContain(`<a href="${linkedIn}">${linkedIn}</a>`);
    expect(sent.text).toContain(`CV: ${SITE}${url}`);
    // The bucket's public address is in neither copy.
    expect(sent.html).not.toContain("r2.dev");
    expect(sent.text).not.toContain("r2.dev");
    // Following the link from the mail hands over what the visitor uploaded.
    const href = sent.html.match(/href="([^"]+)">Priyanka_Kumawat_CV\.pdf<\/a>/)![1];
    expect(href).toBe(`${SITE}${url}`);
    const opened = await open(href.slice(SITE.length));
    expect(opened.status).toBe(200);
    expect(opened.headers.get("content-disposition")).toBe('attachment; filename="Priyanka_Kumawat_CV.pdf"');
    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(PDF);
  });
});
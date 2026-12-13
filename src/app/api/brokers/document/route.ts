import { NextRequest, NextResponse } from "next/server";
import { attachmentObjectKey, attachmentRef, documentTypes, MAX_DOCUMENT_BYTES, readDocument } from "@/lib/attachments";
import { r2Upload } from "@/lib/r2";

/// One document of the broker registration form (/brokers): multipart/form-data
/// with "file", "group" and "index". Stored in the site's R2 bucket under an
/// address nobody can guess (src/lib/attachments.ts), marked not to be cached.
/// The public address of the file is never returned: the form keeps the
/// reference, and the Messages screen streams the file to a signed-in user.
/// One file per request, 4 MB at most — Vercel refuses any larger body.
export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }

  const file = form.get("file");
  const group = String(form.get("group") || "");
  const index = Number(form.get("index"));
  if (!(file instanceof File) || !Number.isInteger(index)) {
    return NextResponse.json({ error: "No file was received." }, { status: 400 });
  }
  if (!attachmentObjectKey(group, index, "pdf")) {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return NextResponse.json({ error: "The file is too large (4 MB maximum)." }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const read = readDocument(file.name, file.size, bytes);
  if ("error" in read) return NextResponse.json({ error: read.error }, { status: 400 });

  // Not null: the group and index were checked above.
  const key = attachmentObjectKey(group, index, read.type)!;
  try {
    await r2Upload(key, bytes, documentTypes[read.type].contentType, { cacheControl: "no-store" });
    return NextResponse.json({ ref: attachmentRef(key) }, { status: 201 });
  } catch (err) {
    console.error("[api/brokers/document] upload error:", err);
    return NextResponse.json({ error: "The file could not be stored right now. Please try again shortly." }, { status: 503 });
  }
}

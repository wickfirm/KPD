import { NextRequest, NextResponse } from "next/server";
import { cvLink, cvObjectKey, cvTypeOf } from "@/lib/cv";
import { r2Upload } from "@/lib/r2";

/// Public CV upload for the contact form's Job Inquiry pane (multipart/form-data,
/// field "file"). Stores the document in the site's R2 bucket, outside the
/// media library and not to be cached (src/lib/cv.ts), and returns the site's
/// own address of the file, which the form then keeps with the submission.
/// Deliberately strict: PDF/DOC/DOCX only, 4 MB cap (Vercel refuses any request
/// body over 4.5 MB before this route runs, so a larger cap only produced an
/// unexplained failure).
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "No file was received." }, { status: 400 });
  }
  // Null for a name without a CV's extension.
  const key = cvObjectKey(file.name);
  if (!key) {
    return NextResponse.json({ error: "Only PDF, DOC and DOCX files are accepted." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "The file is too large (4 MB maximum)." }, { status: 413 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    await r2Upload(key, buffer, cvTypeOf(key), { cacheControl: "no-store" });
    return NextResponse.json({ url: cvLink(key, file.name), name: file.name }, { status: 201 });
  } catch (err) {
    console.error("[api/contact/attachment] upload error:", err);
    return NextResponse.json({ error: "The file could not be stored right now. Please try again shortly." }, { status: 503 });
  }
}

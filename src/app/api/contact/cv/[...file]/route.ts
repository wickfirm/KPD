import { NextRequest, NextResponse } from "next/server";
import { CV_LINK_PATH, cvDownloadName, cvFromLink, cvTypeOf } from "@/lib/cv";
import { r2GetObject } from "@/lib/r2";

/// A CV sent with a job inquiry, at the address the notification email and the
/// Messages screen link (src/lib/cv.ts). The team opens it from the mail, so
/// nobody has to sign in; the address carries a UUID nobody can guess. Only a
/// stored CV is read — nothing else in the bucket has an address here — and it
/// is sent as a download that no cache keeps.
export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string[] }> }) {
  const { file } = await params;
  const path = `${CV_LINK_PATH}${file.join("/")}`;
  const name = req.nextUrl.searchParams.get("name");
  // Read back exactly as the upload wrote it, so one check covers the path and the name.
  const cv = cvFromLink(name === null ? path : `${path}?name=${encodeURIComponent(name)}`);
  if (!cv) return new NextResponse("Not found", { status: 404 });

  try {
    // Copied into its own buffer: a response body must own one.
    const { body } = await r2GetObject(cv.key);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": cvTypeOf(cv.key),
        "Content-Length": String(body.length),
        "Content-Disposition": `attachment; filename="${cvDownloadName(cv.fileName, cv.key)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        // A visitor's file is never a page of the site's own, whatever a browser is told it is.
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (error) {
    if (isMissing(error)) return new NextResponse("This CV is no longer stored.", { status: 404 });
    console.error("[api/contact/cv] read error:", error);
    return new NextResponse("The CV could not be read just now. Open it from Messages in the CMS.", { status: 503 });
  }
}

/// The bucket's answer for a key it does not hold.
function isMissing(error: unknown) {
  const failure = error as { name?: string; $metadata?: { httpStatusCode?: number } } | null;
  return failure?.name === "NoSuchKey" || failure?.$metadata?.httpStatusCode === 404;
}

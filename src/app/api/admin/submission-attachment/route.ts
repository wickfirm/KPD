import { NextRequest, NextResponse } from "next/server";
import { getActor } from "@/lib/auth";
import { canViewPath } from "@/lib/permissions";
import { attachmentKey, documentTypeOf, documentTypes, safeDownloadName } from "@/lib/attachments";
import { r2GetObject } from "@/lib/r2";

/// A file a visitor sent with a form, for the roles that may open the Messages
/// screen (the file belongs to a message). The bucket is public, so the file is
/// read through the API and sent from here: its public address never reaches a
/// browser. ?ref= is the detail's value ("attachment:<key>"), ?name= the name
/// the download is saved under.
export async function GET(req: NextRequest) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "Sign in to the CMS first." }, { status: 401 });
  if (!canViewPath(actor.user.role, "/admin/submissions")) {
    return NextResponse.json({ error: "Your role cannot open messages." }, { status: 403 });
  }
  const key = attachmentKey(req.nextUrl.searchParams.get("ref") || "");
  if (!key) return NextResponse.json({ error: "Unknown file." }, { status: 404 });

  try {
    const { body } = await r2GetObject(key);
    const type = documentTypeOf(key);
    // Copied into its own buffer: a response body must own one.
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": documentTypes[type].contentType,
        "Content-Length": String(body.length),
        "Content-Disposition": `attachment; filename="${safeDownloadName(req.nextUrl.searchParams.get("name") || "", key)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/admin/submission-attachment] read error:", error);
    return NextResponse.json({ error: "The file could not be read." }, { status: 503 });
  }
}

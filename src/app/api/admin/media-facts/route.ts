import { NextRequest, NextResponse } from "next/server";
import { getActor } from "@/lib/auth";
import { mediaFactsHost, mediaFactsTarget, mediaFactsUrls } from "@/lib/media-facts";
import { r2PublicUrl } from "@/lib/r2";

/// The weight of the files a page shows, for the editor's list of its pictures and videos
/// (23 Dec 2026). A browser cannot read the weight of another site's file, so it asks here:
/// { urls: [...] }, and receives { facts: { [url]: { weight, type } | null } }. Only files of
/// the picture bucket and pages of this site are read, and only for someone signed in.
/// Nothing is written.
export async function POST(req: NextRequest) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "Sign in to the CMS first." }, { status: 401 });
  let host = "";
  try {
    host = mediaFactsHost(r2PublicUrl);
  } catch {
    host = "";
  }
  const body = await req.json().catch(() => null);
  const urls = mediaFactsUrls(body, host);
  const facts: Record<string, { weight: number | null; type: string | null } | null> = {};
  // A few at a time: some seventy files are asked about at most, and each answer is small.
  for (let index = 0; index < urls.length; index += 8) {
    const answers = await Promise.all(urls.slice(index, index + 8).map(async (url) => {
      const target = mediaFactsTarget(url, req.nextUrl.origin);
      if (!target) return [url, null] as const;
      try {
        const head = await fetch(target, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(6000) });
        if (!head.ok) return [url, null] as const;
        const weight = Number(head.headers.get("content-length"));
        return [url, { weight: Number.isFinite(weight) && weight > 0 ? weight : null, type: head.headers.get("content-type") }] as const;
      } catch {
        return [url, null] as const;
      }
    }));
    for (const [url, fact] of answers) facts[url] = fact;
  }
  return NextResponse.json({ facts }, { headers: { "Cache-Control": "no-store" } });
}

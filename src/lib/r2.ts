// ─────────────────────────────────────────────────────────────────────────────
// Cloudflare R2 (S3-compatible) asset storage.
// Used by the CMS media library to upload/store images, videos and documents.
// Public delivery goes through the bucket's public base URL (custom domain or
// r2.dev) so all assets are served via the Cloudflare CDN.
// ─────────────────────────────────────────────────────────────────────────────
import { S3Client, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command, CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { SignatureV4 } from "@smithy/signature-v4";
import { Sha256 } from "@smithy/core/checksum";

function s3() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("R2 is not configured (set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)");
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

/** Public CDN URL for an object key stored in the bucket. */
export function r2PublicUrl(key: string): string {
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!base) throw new Error("R2_PUBLIC_BASE_URL is not set");
  return `${base.replace(/\/$/, "")}/${key.replace(/^\//, "")}`;
}

/** Upload a file to R2. Returns the public URL of the stored object.
 *  `cacheControl` replaces the default year-long public caching: a file a
 *  visitor sent (src/lib/attachments.ts) must not be kept by any cache. */
export async function r2Upload(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
  options: { cacheControl?: string } = {},
): Promise<{ key: string; url: string }> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: options.cacheControl ?? "public, max-age=31536000, immutable",
    }),
  );
  return { key, url: r2PublicUrl(key) };
}

/// One stored object, read through the API (never through its public address):
/// how a file a visitor sent is handed to a signed-in CMS user.
export async function r2GetObject(key: string): Promise<{ body: Uint8Array; contentType: string }> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  const stored = await s3().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  return { body: await stored.Body!.transformToByteArray(), contentType: stored.ContentType ?? "application/octet-stream" };
}

/// Short-lived browser-to-R2 PUT URL. Large files never pass through Vercel;
/// the CMS only issues the signature and subsequently registers the R2 URL.
export async function r2PresignedUpload(key: string): Promise<string> {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) throw new Error("R2 is not configured.");
  const hostname = `${accountId}.r2.cloudflarestorage.com`;
  const signer = new SignatureV4({ credentials: { accessKeyId, secretAccessKey }, region: "auto", service: "s3", sha256: Sha256 });
  const signed = await signer.presign({
    method: "PUT",
    protocol: "https:",
    hostname,
    path: `/${bucket}/${key}`,
    // Browser uploads stream their body, so R2 evaluates it as an unsigned
    // payload. Keep that marker in the signed header set; Content-Type stays
    // unsigned because browser MIME detection is not completely uniform.
    headers: { host: hostname, "x-amz-content-sha256": "UNSIGNED-PAYLOAD" },
    query: {},
  }, { expiresIn: 300, unhoistableHeaders: new Set(["x-amz-content-sha256"]) });
  const query = new URLSearchParams(Object.entries(signed.query ?? {}).flatMap(([name, value]) => Array.isArray(value) ? value.map((item) => [name, item]) : [[name, value ?? ""]])).toString();
  return `https://${hostname}${signed.path}${query ? `?${query}` : ""}`;
}

/// Short-lived signed GET link for one object. R2 answers it with
/// Content-Disposition: attachment, so the browser saves the file instead of
/// navigating to it (used for the brochure download after the pop-up form).
export async function r2PresignedDownload(key: string, fileName: string, expiresIn = 600): Promise<string> {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) throw new Error("R2 is not configured.");
  const hostname = `${accountId}.r2.cloudflarestorage.com`;
  const safeName = fileName.replace(/[^A-Za-z0-9._-]+/g, "-");
  // S3 signs the path as sent, so encode each key segment once here and tell the signer not to escape it again.
  const signer = new SignatureV4({ credentials: { accessKeyId, secretAccessKey }, region: "auto", service: "s3", sha256: Sha256, uriEscapePath: false });
  const signed = await signer.presign({
    method: "GET",
    protocol: "https:",
    hostname,
    path: `/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`,
    // Presigned S3 links carry UNSIGNED-PAYLOAD as the payload hash; the marker
    // header only selects it and is left out of the signed headers.
    headers: { host: hostname, "x-amz-content-sha256": "UNSIGNED-PAYLOAD" },
    query: { "response-content-disposition": `attachment; filename="${safeName}"` },
  }, { expiresIn, unsignableHeaders: new Set(["x-amz-content-sha256"]), unhoistableHeaders: new Set(["x-amz-content-sha256"]) });
  // Encode the query exactly as SigV4 canonicalises it (%20, never "+").
  const rfc3986 = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  const query = Object.entries(signed.query ?? {}).flatMap(([name, value]) => (Array.isArray(value) ? value : [value ?? ""]).map((item) => `${rfc3986(name)}=${rfc3986(item)}`)).join("&");
  return `https://${hostname}${signed.path}${query ? `?${query}` : ""}`;
}

/// Vercel rejects request bodies above 4.5 MB before a route can process them.
/// These helpers let the authenticated CMS stream larger (up to 250 MB) files
/// through several small route requests without exposing R2 credentials.
/// R2 rejects a multipart upload whose parts (except the last) are under
/// 5 MiB, so a part arrives as two requests: the first half is held in a
/// staging object and the full part is uploaded when the second half lands.
export async function r2StartMultipartUpload(key: string, contentType: string): Promise<string> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  const result = await s3().send(new CreateMultipartUploadCommand({
    Bucket: bucket, Key: key, ContentType: contentType, CacheControl: "public, max-age=31536000, immutable",
  }));
  if (!result.UploadId) throw new Error("R2 did not create the multipart upload.");
  return result.UploadId;
}

export async function r2UploadPart(key: string, uploadId: string, partNumber: number, body: Uint8Array): Promise<string> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  const result = await s3().send(new UploadPartCommand({ Bucket: bucket, Key: key, UploadId: uploadId, PartNumber: partNumber, Body: body }));
  if (!result.ETag) throw new Error("R2 did not return an upload-part tag.");
  return result.ETag;
}

/// Private, unguessable holding place for the first half of one part. Derived
/// from the upload id on the server, so a client cannot point it at another object.
export function r2StagingKey(key: string, uploadId: string, partNumber: number): string {
  return `cms/_staging/${createHash("sha256").update(`${key}\n${uploadId}`).digest("hex").slice(0, 40)}/${partNumber}`;
}

export async function r2StageChunk(key: string, uploadId: string, partNumber: number, body: Uint8Array): Promise<void> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  await s3().send(new PutObjectCommand({ Bucket: bucket, Key: r2StagingKey(key, uploadId, partNumber), Body: body, ContentType: "application/octet-stream", CacheControl: "no-store" }));
}

/// Uploads one part made of the staged first half plus `rest`, then drops the
/// staging object. Returns the part's ETag.
export async function r2UploadStagedPart(key: string, uploadId: string, partNumber: number, rest: Uint8Array): Promise<string> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  const stagingKey = r2StagingKey(key, uploadId, partNumber);
  const staged = await s3().send(new GetObjectCommand({ Bucket: bucket, Key: stagingKey }));
  const head = staged.Body ? await staged.Body.transformToByteArray() : null;
  if (!head?.length) throw new Error(`The first half of part ${partNumber} is missing. Try the upload again.`);
  const body = new Uint8Array(head.length + rest.length);
  body.set(head, 0);
  body.set(rest, head.length);
  const eTag = await r2UploadPart(key, uploadId, partNumber, body);
  await r2Delete(stagingKey).catch((error) => console.error("[r2] staging cleanup failed:", error));
  return eTag;
}

/// Cancels an unfinished multipart upload (and the staged half of `partNumber`, if any).
export async function r2AbortMultipartUpload(key: string, uploadId: string, partNumber?: number): Promise<void> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  if (partNumber) await r2Delete(r2StagingKey(key, uploadId, partNumber)).catch(() => undefined);
  await s3().send(new AbortMultipartUploadCommand({ Bucket: bucket, Key: key, UploadId: uploadId }));
}

export async function r2CompleteMultipartUpload(key: string, uploadId: string, parts: { partNumber: number; eTag: string }[]): Promise<{ key: string; url: string }> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  await s3().send(new CompleteMultipartUploadCommand({
    Bucket: bucket,
    Key: key,
    UploadId: uploadId,
    MultipartUpload: { Parts: parts.map((part) => ({ PartNumber: part.partNumber, ETag: part.eTag })) },
  }));
  return { key, url: r2PublicUrl(key) };
}

/** Delete an object from R2 (silently succeeds if it doesn't exist). */
export async function r2Delete(key: string): Promise<void> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  await s3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export type R2ObjectSummary = { key: string; size: number; lastModified: Date };

/** List objects in the bucket (used by the media library's "import existing files" action). */
export async function r2List(prefix = "", maxObjects = 2000): Promise<R2ObjectSummary[]> {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("R2_BUCKET is not set");
  const client = s3();
  const objects: R2ObjectSummary[] = [];
  let token: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix || undefined,
        ContinuationToken: token,
        MaxKeys: 1000,
      }),
    );
    for (const object of page.Contents ?? []) {
      if (object.Key) {
        objects.push({ key: object.Key, size: object.Size ?? 0, lastModified: object.LastModified ?? new Date(0) });
      }
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token && objects.length < maxObjects);
  return objects.slice(0, maxObjects);
}

/** Collision-safe object key for CMS uploads: cms/<date>/<uuid><extension>. */
export function buildCmsKey(fileName: string): string {
  const extension = fileName.toLowerCase().match(/\.[a-z0-9]{1,8}$/)?.[0] || "";
  return `cms/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}${extension}`;
}

/** Best-effort MIME type from a file extension (used when importing existing R2 objects). */
export function contentTypeFromKey(key: string): string {
  const extension = key.toLowerCase().match(/\.([a-z0-9]{1,8})(?:\?|$)/)?.[1] ?? "";
  const map: Record<string, string> = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
    gif: "image/gif", svg: "image/svg+xml", mp4: "video/mp4", pdf: "application/pdf",
  };
  return map[extension] ?? "application/octet-stream";
}

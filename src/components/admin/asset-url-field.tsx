"use client";

import { ChangeEvent, useId, useState } from "react";
import { contentTypeForFile, uploadCmsAsset } from "@/lib/cms-upload";
import { describeFile, type MediaKind, type MediaUse } from "@/lib/media-facts";
import { readLocalFilePixels } from "@/lib/media-pixels";

/// A box that takes videos only speaks of a video; any other box of a picture (a PDF is a picture's weight here).
const kindOfBox = (accept: string): MediaKind => (/video\//i.test(accept) && !/image\//i.test(accept) ? "video" : "picture");

const MAX_BYTES = 250 * 1024 * 1024;

/// The same limits the upload route enforces, written for the person choosing the file.
function uploadSpec(accept: string) {
  const names = accept.split(",").map((part) => part.trim().toLowerCase()).flatMap((part) => {
    if (part === "image/*") return ["JPG", "PNG", "WebP", "GIF", "SVG"];
    if (part === "image/jpeg") return ["JPG"];
    if (part === "image/png") return ["PNG"];
    if (part === "image/webp") return ["WebP"];
    if (part === "image/gif") return ["GIF"];
    if (part === "image/svg+xml") return ["SVG"];
    if (part === "video/mp4") return ["MP4"];
    if (part === "video/webm") return ["WebM"];
    if (part === "application/pdf") return ["PDF"];
    return [];
  });
  const unique = [...new Set(names)];
  const list = unique.length <= 1 ? (unique[0] ?? "A supported file") : `${unique.slice(0, -1).join(", ")} or ${unique[unique.length - 1]}`;
  return `${list}. Maximum size 250 MB.`;
}

export function AssetUrlField({ name, defaultValue = "", value, onChange, accept = "image/*,video/mp4,video/webm,application/pdf", placeholder, fileLabel = "file", hidePreview = false, specs, fileUse = "picture" }: { name?: string; defaultValue?: string; value?: string; onChange?: (value: string) => void; accept?: string; placeholder?: string; fileLabel?: string; hidePreview?: boolean; specs?: string; fileUse?: MediaUse }) {
  const [internalUrl, setInternalUrl] = useState(defaultValue);
  const url = value ?? internalUrl;
  const fieldId = useId();
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const spec = uploadSpec(accept);
    if (!contentTypeForFile(file)) {
      setStatus(`This file is not an accepted type. ${spec}`);
      event.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      setStatus(`This file is ${(file.size / 1024 / 1024).toFixed(0)} MB. ${spec}`);
      event.target.value = "";
      return;
    }
    setUploading(true); setStatus("Uploading…");
    // The file's size in pixels and its weight are told as soon as it is chosen (23 Dec 2026), with a
    // word when it is heavy for a web page: the moment to choose a smaller one. The upload's own
    // message does not wait for the reading: it comes as on the line before, and the file's facts follow.
    const kind: MediaKind = file.type.startsWith("video/") ? "video" : kindOfBox(accept);
    const facts = readLocalFilePixels(file).then((pixels) => describeFile(file.size, kind, pixels?.width, pixels?.height, fileUse));
    try {
      const next = await uploadCmsAsset(file, setStatus);
      if (onChange) onChange(next); else setInternalUrl(next);
      setStatus("Uploaded and selected.");
      void facts.then((text) => setStatus(`Uploaded and selected. ${text}`));
    } catch (error) { setStatus(error instanceof Error ? error.message : "Upload failed."); }
    finally { setUploading(false); event.target.value = ""; }
  }
  function update(next: string) { if (onChange) onChange(next); else setInternalUrl(next); }
  return <><input type="hidden" name={name} value={url} /><div className="cms-media-picker"><div className="cms-media-picker__action"><input id={fieldId} type="file" accept={accept} onChange={upload} disabled={uploading} aria-label={`Upload ${fileLabel}`} /><label htmlFor={fieldId}>{uploading ? "Uploading…" : url ? `Replace ${fileLabel}` : `Upload ${fileLabel}`}</label><small>{specs ? `${specs} ${uploadSpec(accept)}` : uploadSpec(accept)}</small><small aria-live="polite">{status || (url ? "File selected" : "")}</small></div>{url && !hidePreview && /\.(?:png|jpe?g|webp|gif|svg)(?:\?|$)/i.test(url) ? <img className="cms-asset-preview" src={url} alt="Selected asset preview" /> : null}</div><details className="cms-advanced-input"><summary>Use an existing file link</summary><input value={url} onChange={(event) => update(event.target.value)} placeholder={placeholder} aria-describedby={`${fieldId}-help`} /><small id={`${fieldId}-help`}>For a previously hosted file only.</small></details></>;
}

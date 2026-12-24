// ─────────────────────────────────────────────────────────────────────────────
// The pixel size of a picture or a video, read in the editor's browser (23 Dec
// 2026): the browser is given the file and tells what it decoded, which is what
// a visitor's browser will show. Browser only (document, Image, video); no
// React, so the editor's boxes and the page's list share it.
// ─────────────────────────────────────────────────────────────────────────────

export type MediaPixels = { width: number; height: number };

export function kindOfAddress(src: string): "picture" | "video" {
  return /\.(?:mp4|webm|mov|m4v|ogg)(?:[?#]|$)/i.test(src) ? "video" : "picture";
}

function pixelsOfVideo(src: string): Promise<MediaPixels> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    // A browser only loads the metadata of a video once it is allowed to; it needs no gesture for that.
    video.muted = true;
    const timer = window.setTimeout(() => { video.removeAttribute("src"); video.load(); reject(new Error("The video did not load in time.")); }, 45_000);
    const done = (pixels: MediaPixels | null) => {
      window.clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      if (pixels) resolve(pixels); else reject(new Error("The video has no size."));
    };
    video.onloadedmetadata = () => done(video.videoWidth && video.videoHeight ? { width: video.videoWidth, height: video.videoHeight } : null);
    video.onerror = () => done(null);
    video.src = src;
  });
}

function pixelsOfImage(src: string): Promise<MediaPixels> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => (image.naturalWidth && image.naturalHeight ? resolve({ width: image.naturalWidth, height: image.naturalHeight }) : reject(new Error("The picture has no size.")));
    image.onerror = () => reject(new Error("The picture did not load."));
    image.src = src;
  });
}

/// The pixel size of a file at an address, as a browser shows it. Rejects when the file
/// does not load or has no size (an SVG without one, a broken file).
export function readMediaPixels(src: string): Promise<MediaPixels> {
  return kindOfAddress(src) === "video" ? pixelsOfVideo(src) : pixelsOfImage(src);
}

/// The pixel size of a file the editor has just chosen, before it is uploaded. A file of this
/// browser's own has no address to tell its kind by, so the file's type does. Null where the
/// browser could not read it (a PDF, an SVG without a size): its weight is still known.
export async function readLocalFilePixels(file: File): Promise<MediaPixels | null> {
  const url = URL.createObjectURL(file);
  try {
    return await (file.type.startsWith("video/") ? pixelsOfVideo(url) : pixelsOfImage(url));
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/// Reads several addresses, a few at a time, and tells of each as it is known:
/// `onOne(address, pixels | null)`. Resolves when all are done.
export async function readManyPixels(addresses: readonly string[], onOne: (address: string, pixels: MediaPixels | null) => void, atATime = 4): Promise<void> {
  const queue = [...addresses];
  const worker = async () => {
    for (let address = queue.shift(); address !== undefined; address = queue.shift()) {
      let pixels: MediaPixels | null = null;
      try {
        pixels = await readMediaPixels(address);
      } catch {
        pixels = null;
      }
      onOne(address, pixels);
    }
  };
  await Promise.all(Array.from({ length: Math.min(atATime, queue.length) }, () => worker()));
}

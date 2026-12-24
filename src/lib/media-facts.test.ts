import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { describeFile, formatPixels, formatWeight, heavyPictureBytes, heavyVideoBytes, mediaFactsHost, mediaFactsTarget, mediaFactsUrls, mediaNote } from "./media-facts";

describe("what an editor is told of a file's size (23 Dec 2026)", () => {
  it("has the picture box tell the chosen file without holding back the upload's own message, and read a video as a video", () => {
    const box = readFileSync(join(process.cwd(), "src/components/admin/asset-url-field.tsx"), "utf8");
    expect(box).toMatch(/setStatus\("Uploaded and selected\."\);\s*\r?\n\s*void facts\.then\(\(text\) => setStatus\(`Uploaded and selected\. \$\{text\}`\)\);/);
    expect(box).toContain('file.type.startsWith("video/") ? "video" : kindOfBox(accept)');
    expect(box).toContain("describeFile(file.size, kind, pixels?.width, pixels?.height, fileUse)");
    const pixels = readFileSync(join(process.cwd(), "src/lib/media-pixels.ts"), "utf8");
    expect(pixels).toContain('file.type.startsWith("video/") ? pixelsOfVideo(url) : pixelsOfImage(url)');
  });

  it("gives the weight in the unit a person reads", () => {
    expect(formatWeight(400_000)).toBe("391 KB");
    expect(formatWeight(1_500_000)).toBe("1.4 MB");
    expect(formatWeight(16_967_210)).toBe("16 MB");
    expect(formatWeight(null)).toBe("");
    expect(formatWeight(0)).toBe("");
    expect(formatWeight(Number.NaN)).toBe("");
    expect(formatPixels(6000, 4097)).toBe("6000 × 4097 px");
    expect(formatPixels(6000, null)).toBe("");
  });

  it("says a file is heavy from the weight a visitor feels, very heavy from twice that, and a picture very large from 4000 px wide", () => {
    expect(mediaNote("picture", 1_000_000, 1920)).toBe("");
    // The limit is the weight as it is written: a file read as "1.4 MB" is not heavy, one read as "1.6 MB" is.
    expect(formatWeight(heavyPictureBytes - 1)).toBe("1.5 MB");
    expect(mediaNote("picture", heavyPictureBytes - 1, 1920)).toBe("");
    expect(mediaNote("picture", heavyPictureBytes + 1, 1920)).toMatch(/^heavy for a web page: /);
    expect(mediaNote("video", heavyVideoBytes - 1)).toBe("");
    expect(mediaNote("video", heavyVideoBytes + 1)).toMatch(/^heavy for a web page/);
    expect(mediaNote("picture", 2_000_000, 1920)).toMatch(/^heavy for a web page: /);
    expect(mediaNote("picture", 16_967_210, 6000)).toBe("very heavy for a web page (16 MB): every visitor downloads it, so make it smaller; very large (6000 px wide): 2000 to 2500 px is enough for a full-screen picture");
    expect(mediaNote("picture", 2_000_000, 6000)).toMatch(/very large \(6000 px wide\)/);
    expect(mediaNote("video", 14_000_000)).toBe("");
    expect(mediaNote("video", 16_000_000)).toMatch(/^heavy for a web page/);
    expect(mediaNote("video", 40_000_000)).toMatch(/^very heavy/);
    expect(mediaNote("picture", null, 1920)).toBe("");
    // A logo stands small whatever the screen: not a full-screen picture's advice.
    expect(mediaNote("picture", 212_000, 4267, "logo")).toBe("very large for a logo (4267 px wide): a logo needs no more than about 1000 px");
    expect(describeFile(212_000, "picture", 4267, 3200, "logo")).toBe("207 KB, 4267 × 3200 px. Very large for a logo (4267 px wide): a logo needs no more than about 1000 px.");
  });

  it("tells a file the editor has just chosen: its weight, its pixels, and a word", () => {
    expect(describeFile(16_967_210, "picture", 6000, 4097)).toBe("16 MB, 6000 × 4097 px. Very heavy for a web page (16 MB): every visitor downloads it, so make it smaller; very large (6000 px wide): 2000 to 2500 px is enough for a full-screen picture.");
    expect(describeFile(300_000, "picture", null, null)).toBe("293 KB.");
    expect(describeFile(300_000, "picture", 1920, 1080)).toBe("293 KB, 1920 × 1080 px.");
  });

  it("asks about the bucket's files and the site's own pages only, each once", () => {
    const host = mediaFactsHost((key) => `https://pub-example.r2.dev/${key}`);
    expect(host).toBe("pub-example.r2.dev");
    expect(mediaFactsHost(() => {
      throw new Error("not configured");
    })).toBe("");
    const urls = ["https://pub-example.r2.dev/a.jpg", "/assets/a.png", "https://evil.test/a.jpg", "http://pub-example.r2.dev/a.jpg", "https://user:pw@pub-example.r2.dev/a.jpg", "//evil.test/x", "/\\evil.test/x", 7, null, "", "https://pub-example.r2.dev/a.jpg"];
    expect(mediaFactsUrls({ urls }, host)).toEqual(["https://pub-example.r2.dev/a.jpg", "/assets/a.png"]);
    expect(mediaFactsUrls({ urls }, "")).toEqual(["/assets/a.png"]);
    expect(mediaFactsUrls(null, host)).toEqual([]);
    expect(mediaFactsUrls({ urls: "https://pub-example.r2.dev/a.jpg" }, host)).toEqual([]);
  });

  it("reads a page of the site on the site itself, and nothing from another host", () => {
    expect(mediaFactsTarget("/assets/a.png", "https://www.kpd.ae")).toBe("https://www.kpd.ae/assets/a.png");
    expect(mediaFactsTarget("https://pub-example.r2.dev/a.jpg", "https://www.kpd.ae")).toBe("https://pub-example.r2.dev/a.jpg");
    expect(mediaFactsTarget("//evil.test/x", "https://www.kpd.ae")).toBeNull();
  });
});

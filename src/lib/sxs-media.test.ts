import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applySxsMediaMap, type SxsContent } from "./sxs-content";
import { communitySlides, designedAmenities, galleryImages, heroGallery, sxsMedia, sxsMediaItems, sxsPageMedia } from "./sxs-media";

describe("every picture and video the landing page shows (23 Dec 2026)", () => {
  it("with nothing saved, is the designed files in the order of the page, and no file has another it replaced", () => {
    const media = sxsPageMedia({} as unknown as SxsContent);
    expect(media.slice(0, heroGallery.length).map((item) => item.src)).toEqual(heroGallery.map((item) => item.src));
    expect(media.every((item) => item.designedSrc === undefined && item.designed)).toBe(true);
    // The floor plans are named as their tabs are, and the layouts the editor saved beside a plan are not designed files.
    expect(media.filter((item) => item.section === "Floor plans").map((item) => item.label).slice(0, 4)).toEqual(["1 bedroom plan", "2 bedrooms plan", "3 bedrooms plan", "penthouse plan"]);
    // The page's order: the opening screen and its film, the residences, the interiors, the gallery and architecture,
    // the amenities, the community, the two maps, the floor plans, the contact background, the logos.
    expect([...new Set(media.map((item) => item.section))]).toEqual([
      "Hero", "The residences", "Interiors", "Gallery and architecture", "Amenities", "Community and location", "Floor plans", "Enquiry and buttons", "Brand images",
    ]);
    expect(media.filter((item) => item.section === "Amenities")).toHaveLength(designedAmenities.length);
    expect(media.filter((item) => item.section === "Gallery and architecture").map((item) => item.label)).toEqual([...galleryImages.map((_item, index) => `Gallery picture${index ? ` ${index + 1}` : ""}`), "Architecture picture"]);
    expect(media.filter((item) => item.section === "Community and location").map((item) => item.label)).toEqual([
      ...communitySlides.map((_item, index) => `Community picture${index ? ` ${index + 1}` : ""}`), "Map on a computer", "Map on a phone",
    ]);
    expect(media.filter((item) => item.kind === "video")).toMatchObject([{ section: "Hero", label: "Hero video" }]);
    // The brand's logos and its two marks, which the loader and the residence's marker draw, are listed as logos; no other file is.
    expect(media.filter((item) => item.section === "Brand images").map((item) => [item.label, item.use])).toEqual([
      ["Logo, white", "logo"], ["Logo, black", "logo"], ["Hero logo", "logo"], ["White mark", "logo"], ["Black mark", "logo"],
    ]);
    expect(media.filter((item) => item.use !== undefined)).toHaveLength(5);
    // Every box of the brand's pictures is the page's, so a mark the editor replaced is listed as replaced.
    expect(sxsPageMedia({ brand: { markWhite: "https://example.test/mark.png" } } as unknown as SxsContent).find((item) => item.label === "White mark")).toMatchObject({ src: "https://example.test/mark.png", designed: false, designedSrc: applySxsMediaMap("/assets/brand/s-mark-white.png"), use: "logo" });
  });

  it("reads each box as the page does: the saved address, and the designed file where the box is empty or holds no address", () => {
    expect(sxsMedia({ hero: { media: "https://example.test/film.webm" } } as unknown as SxsContent, "hero", "media", "designed")).toBe("https://example.test/film.webm");
    expect(sxsMedia({ hero: { media: "/assets/film.webm" } } as unknown as SxsContent, "hero", "media", "designed")).toBe("/assets/film.webm");
    expect(sxsMedia({ hero: { media: "not an address" } } as unknown as SxsContent, "hero", "media", "designed")).toBe("designed");
    expect(sxsMedia({} as unknown as SxsContent, "hero", "media", "designed")).toBe("designed");
    expect(sxsMediaItems({ hero: { gallery: ["https://example.test/one.jpg"] } } as unknown as SxsContent, "hero", "gallery", heroGallery).map((item) => item.src)).toEqual(["https://example.test/one.jpg"]);
    expect(sxsMediaItems({ hero: { gallery: [{ media: "https://example.test/two.jpg", alt: "Two" }] } } as unknown as SxsContent, "hero", "gallery", heroGallery)[0]).toMatchObject({ src: "https://example.test/two.jpg", alt: "Two", position: heroGallery[0].position });
    expect(sxsMediaItems({ hero: { gallery: [] } } as unknown as SxsContent, "hero", "gallery", heroGallery).length).toBe(heroGallery.length);
    // A list is read, not copied: the designed one is left as it is.
    const before = JSON.stringify(heroGallery);
    sxsMediaItems({ hero: { gallery: [{ src: "https://example.test/x.jpg" }] } } as unknown as SxsContent, "hero", "gallery", heroGallery);
    expect(JSON.stringify(heroGallery)).toBe(before);
  });

  it("gives a replaced file the designed file it replaced, and leaves a switched-off section out", () => {
    const content = {
      hero: { gallery: ["https://example.test/one.jpg", ...heroGallery.slice(1).map((item) => item.src)], media: "https://example.test/film.webm" },
      apartments: { images: ["https://example.test/a.jpg", "https://example.test/b.jpg", "https://example.test/c.jpg"] },
    } as unknown as SxsContent;
    const media = sxsPageMedia(content, ["amenities", "community", "location"]);
    // The designed file is given at its address on the bucket, where it has one: saved content holds that address.
    expect(media[0]).toMatchObject({ section: "Hero", label: "Opening picture", src: "https://example.test/one.jpg", designedSrc: applySxsMediaMap(heroGallery[0].src), designed: false });
    expect(media[1]?.label).toBe("Opening picture 2");
    expect(media[1]?.designedSrc).toBeUndefined();
    expect(media[1]?.designed).toBe(true);
    // A box of one file: the designed file while the box is empty, the same file at its address on the bucket, else the editor's.
    const designedVideo = "/assets/hero/video-1788257574774.mp4";
    expect(sxsPageMedia({} as unknown as SxsContent).find((item) => item.label === "Hero video")).toMatchObject({ src: designedVideo, designed: true });
    expect(sxsPageMedia({} as unknown as SxsContent).find((item) => item.label === "Hero video")?.designedSrc).toBeUndefined();
    expect(sxsPageMedia({ hero: { media: applySxsMediaMap(designedVideo) } } as unknown as SxsContent).find((item) => item.label === "Hero video")?.designed).toBe(true);
    expect(media.find((item) => item.label === "Hero video")).toMatchObject({ src: "https://example.test/film.webm", kind: "video", designed: false, designedSrc: applySxsMediaMap(designedVideo) });
    expect(sxsPageMedia({} as unknown as SxsContent).filter((item) => !item.designed)).toEqual([]);
    expect(media.filter((item) => item.section === "Interiors").map((item) => item.label)).toEqual(["Opening picture, left", "Opening picture, right", "Closing picture"]);
    expect(media.some((item) => item.section === "Amenities" || item.section === "Community and location")).toBe(false);
    // The community off and the location on: only the two maps of that group are on the page.
    expect(sxsPageMedia(content, ["community"]).filter((item) => item.section === "Community and location").map((item) => item.label)).toEqual(["Map on a computer", "Map on a phone"]);
    // The opening screen and the film off: none of their files.
    expect(sxsPageMedia(content, ["home", "video"].map((id) => id)).some((item) => item.section === "Hero")).toBe(false);
    // The contact background: the saved picture, with the architecture picture the page shows while the box is empty.
    expect(sxsPageMedia(content).find((item) => item.label === "Contact background picture")?.designedSrc).toBeUndefined();
    expect(sxsPageMedia({ footer: { background: "https://example.test/contact.jpg" } } as unknown as SxsContent).find((item) => item.label === "Contact background picture")).toMatchObject({ src: "https://example.test/contact.jpg" });
  });

  it("has the page read its pictures through the same readers, and the editor show the list, so they cannot drift apart", () => {
    const page = readFileSync(join(process.cwd(), "src/components/public/sxs/SevenXSevenFresh.tsx"), "utf8");
    expect(page).toContain("=> sxsMedia(content, section, key, fallback);");
    expect(page).toContain("=> sxsMediaItems(content, section, key, fallback);");
    expect(page).toContain('from "@/lib/sxs-media";');
    expect(page).not.toContain("const heroGallery = [");
    const editor = readFileSync(join(process.cwd(), "src/app/admin/(dashboard)/seven-x-seven/page.tsx"), "utf8");
    expect(editor).toContain("<SxsMediaPanel media={sxsPageMedia(content, hiddenSections)} />");
  });
});

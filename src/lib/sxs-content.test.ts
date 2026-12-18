import { describe, expect, it } from "vitest";
import { sxsDefaults } from "./sxs-defaults";
import {
  amenitySnapPoints, applySxsMediaMap, designedInteriors, interiorImagesFields, mergeSxsContent,
  readAmenities, readFloorPlans, readInteriorImages, scrollSnapPoints, type SxsAmenity, type SxsFloorPlan,
} from "./sxs-content";
import mediaMap from "./sxs-r2-map.json";

const plans = sxsDefaults.floorplans.plans as Record<"one" | "two" | "three" | "penthouse", SxsFloorPlan>;

describe("seven x seven content", () => {
  it("keeps the designed copy when a saved field is blank", () => {
    const merged = mergeSxsContent({ hero: { headline: "  ", body: "A private address." } });
    expect(merged.hero.body).toBe("A private address.");
    expect(merged.hero.headline).toBe("  ");
    expect(merged.about.headline).toBe(sxsDefaults.about.headline);
  });

  it("keeps the three-bedroom legend to the rooms already confirmed", () => {
    const floorPlans = readFloorPlans(plans, plans);
    expect(floorPlans.three.legend.map((row) => row[1])).toEqual(["powder room", "kitchen", "living & dining area", "laundry", "store room"]);
    expect(floorPlans.three.legend.some((row) => row[1] === "bedroom 2")).toBe(false);
  });

  it("points every designed asset at R2", () => {
    const paths = new Set<string>();
    const walk = (value: unknown) => {
      if (typeof value === "string" && value.startsWith("/assets/")) paths.add(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") Object.values(value).forEach(walk);
    };
    walk(sxsDefaults);
    const map = mediaMap as Record<string, string>;
    for (const path of paths) expect(map[path], path).toMatch(/^https:\/\//);
    const migrated = applySxsMediaMap(sxsDefaults);
    expect(migrated.hero.media).toMatch(/^https:\/\//);
  });
});

// ── Client feedback of 18 Dec 2026: the amenities and the interiors pictures ──

describe("the amenities of the landing page", () => {
  const designed = applySxsMediaMap(sxsDefaults.amenities.items as SxsAmenity[]);

  it("are the designed fifteen, with an icon each, while the saved list says nothing", () => {
    expect(designed).toHaveLength(15);
    expect(designed.every((item) => item.icon && item.label && item.src)).toBe(true);
    expect(readAmenities(undefined, designed)).toEqual(designed);
    expect(readAmenities([], designed)).toBe(designed);
    expect(readAmenities([{ src: "/a.png" }, "a string", null], designed)).toBe(designed);
  });

  it("are the saved list in its order, each with its picture, description, name, caption and icon", () => {
    const saved = [
      { src: "/b.png", alt: "B", label: " Second saved ", caption: " A caption ", icon: "sun" },
      { label: "A name without a picture" },
      { src: "/a.png", alt: "A", label: "First saved" },
    ];
    expect(readAmenities(saved, designed)).toEqual([
      { src: "/b.png", alt: "B", label: "Second saved", caption: "A caption", icon: "sun" },
      { src: "/a.png", alt: "A", label: "First saved", caption: "", icon: "" },
    ]);
    // One amenity is a list of its own.
    expect(readAmenities(saved.slice(0, 1), designed)).toHaveLength(1);
  });
});

describe("the interiors pictures of the landing page", () => {
  const designed = designedInteriors();
  const legacy = { imageOne: "/one.png", imageTwo: "", imageTen: "/ten.png", gallery: [{ src: "/3.png", alt: "three" }, { src: "", alt: "no picture" }, "/4.png"] };

  it("are, while the editor's list is not saved, the three pictures and the list the editor had before, as the page showed them", () => {
    const defaults = applySxsMediaMap(sxsDefaults.apartments as unknown as Record<string, unknown>);
    expect(designed).toEqual([
      { src: defaults.imageOne, alt: "", caption: "" },
      { src: defaults.imageTwo, alt: "", caption: "" },
      ...(defaults.gallery as SxsAmenity[]).map(({ src, alt }) => ({ src, alt, caption: "" })),
      { src: defaults.imageTen, alt: "", caption: "" },
    ]);
    expect(readInteriorImages({})).toEqual(designed);
    // The second picture left empty is the designed one; a list entry without a picture is skipped.
    expect(readInteriorImages(legacy)).toEqual([
      { src: "/one.png", alt: "", caption: "" },
      { src: designed[1].src, alt: "", caption: "" },
      { src: "/3.png", alt: "three", caption: "" },
      { src: "/4.png", alt: "", caption: "" },
      { src: "/ten.png", alt: "", caption: "" },
    ]);
    // An empty list is the designed one, as it always was.
    expect(readInteriorImages({ ...legacy, gallery: [] }).slice(2, -1)).toEqual(designed.slice(2, -1));
  });

  it("are the editor's list, in its order, with each picture's own description and caption", () => {
    const images = [{ src: "/1.png", alt: "One", caption: "First" }, { src: "/2.png", alt: "", caption: "" }, { src: "/3.png", alt: "Three", caption: "Last" }];
    expect(readInteriorImages({ images, ...legacy })).toEqual(images);
  });

  it("ignore a list too short for the layout, and anything in one that is not a picture's address", () => {
    expect(readInteriorImages({ images: [{ src: "/1.png" }, { src: "/2.png" }] })).toEqual(designed);
    expect(readInteriorImages({ images: [{ src: "javascript:alert(1)" }, { src: "one.png" }, { src: "/3.png" }] })).toEqual(designed);
  });

  it("round-trip through what is stored: the list, and the three pictures and the list an older page reads", () => {
    const images = [...designed.slice(0, 2), { src: "/new.png", alt: "New", caption: "A caption" }, designed[designed.length - 1]];
    const stored = interiorImagesFields(images);
    expect(stored).toEqual({
      images,
      imageOne: designed[0].src,
      imageTwo: designed[1].src,
      imageTen: designed[designed.length - 1].src,
      gallery: [{ src: "/new.png", alt: "New" }],
    });
    expect(readInteriorImages(stored)).toEqual(images);
  });
});

describe("where the scroll of the landing page rests", () => {
  // The points the page had from its first version to 17 Dec 2026: fifteen fixed, then one per
  // amenity across the five screens of the sequence.
  const always = [0, 1, 2, 3, 7.8, 8.8, 14.3, 15.3, ...Array.from({ length: 15 }, (_, index) => 16.3 + (index * 5) / 14), 22.3, 23.3, 24.3, 25.3, 30.3, 31.3];

  it("with the designed amenities, on the points it always had", () => {
    expect(scrollSnapPoints(15).length).toBe(always.length);
    scrollSnapPoints(15).forEach((point, index) => expect(point).toBeCloseTo(always[index], 10));
  });

  it("with any other number of amenities, one point per amenity over the same five screens", () => {
    const sixteen = scrollSnapPoints(16);
    expect(sixteen.length).toBe(30);
    expect(sixteen[8]).toBe(16.3);
    expect(sixteen[23]).toBeCloseTo(21.3, 10);
    expect(sixteen.slice(24)).toEqual([22.3, 23.3, 24.3, 25.3, 30.3, 31.3]);
    expect(amenitySnapPoints(1)).toEqual([16.3]);
    expect(amenitySnapPoints(0)).toEqual([16.3]);
  });
});

import { describe, expect, it } from "vitest";
import { sxsDefaults } from "./sxs-defaults";
import {
  amenitySnapPoints, applySxsMediaMap, designedInteriors, floorPlanHasLegend, interiorImagesFields, mergeSxsContent,
  liveSnapPoints, readAmenities, readFloorPlanLayouts, readFloorPlans, readInteriorImages, scrollSnapPoints,
  sxsDesignedProgress, sxsHeroBuilding, sxsLiveProgress, sxsStageLength, sxsStages, SXS_STAGE_END,
  type FloorPlanKey, type SxsAmenity, type SxsFloorPlan,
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

// ── Client feedback of 22 Dec 2026: sections switched off, the building of the opening screen, the floor plans ──

describe("the scroll of the desktop page with sections switched off", () => {
  it("is the designed timeline, in stretches that follow one another from 0 to its end", () => {
    expect(sxsStages[0]).toEqual({ id: "home", from: 0, to: 1 });
    sxsStages.forEach((stage, index) => {
      if (index) expect(stage.from).toBe(sxsStages[index - 1].to);
    });
    expect(sxsStages.at(-1)?.to).toBe(SXS_STAGE_END);
    expect(sxsStageLength([])).toBeCloseTo(SXS_STAGE_END, 10);
  });

  it("with nothing hidden, leaves the designed numbers as they are", () => {
    for (const point of [...scrollSnapPoints(16), 0, SXS_STAGE_END]) {
      expect(sxsDesignedProgress(point, [])).toBe(point);
      expect(sxsLiveProgress(point, [])).toBe(point);
    }
    expect(liveSnapPoints(16, [])).toEqual(scrollSnapPoints(16));
  });

  it("takes a hidden stretch out: the scroll before it is as it was, and after it is that much sooner", () => {
    const hidden = ["floor-plans"];
    expect(sxsStageLength(hidden)).toBeCloseTo(30.3, 10);
    // The end of the location (23.3) is now also the place the payment plan starts from (designed 24.3).
    expect(sxsDesignedProgress(22.8, hidden)).toBeCloseTo(22.8, 10);
    expect(sxsDesignedProgress(23.3, hidden)).toBe(24.3);
    // The payment plan, designed from 24.3, follows the location: half a screen on it is designed 24.8.
    expect(sxsDesignedProgress(23.8, hidden)).toBeCloseTo(24.8, 10);
    expect(sxsDesignedProgress(29.3, hidden)).toBeCloseTo(30.3, 10);
    expect(sxsLiveProgress(23.3, hidden)).toBeCloseTo(23.3, 10);
    expect(sxsLiveProgress(24.3, hidden)).toBeCloseTo(23.3, 10);
    expect(sxsLiveProgress(25.3, hidden)).toBeCloseTo(24.3, 10);
    expect(sxsLiveProgress(SXS_STAGE_END, hidden)).toBeCloseTo(30.3, 10);
  });

  it("moves back and forth without drift", () => {
    for (const hidden of [["floor-plans"], ["amenities", "contact"], ["about-sevenxseven", "gallery", "payment-plan", "location"]]) {
      for (let live = 0; live <= sxsStageLength(hidden) + 1e-9; live = Math.round((live + 0.37) * 100) / 100) {
        expect(sxsLiveProgress(sxsDesignedProgress(live, hidden), hidden)).toBeCloseTo(live, 9);
      }
    }
  });

  it("rests where it did before a hidden stretch, and that much sooner after it", () => {
    const designed = scrollSnapPoints(15);
    const near = (point: number) => Math.round(point * 1e6) / 1e6;
    const withoutFloorPlans = liveSnapPoints(15, ["floor-plans"]);
    expect(withoutFloorPlans.filter((point) => point <= 23.3)).toEqual(designed.filter((point) => point <= 23.3));
    // The floor plans' own resting point (24.3) has fallen onto the location's (23.3), and the rest is a screen sooner.
    expect(withoutFloorPlans.filter((point) => point === 23.3)).toHaveLength(1);
    expect(withoutFloorPlans.filter((point) => point > 23.3).map(near)).toEqual(designed.filter((point) => point > 24.3).map((point) => near(point - 1)));

    // The amenities' fifteen resting points fall onto the one before them; what follows is six screens sooner.
    const withoutAmenities = liveSnapPoints(15, ["amenities"]);
    expect(withoutAmenities.slice(0, withoutAmenities.indexOf(15.3) + 1)).toEqual(designed.filter((point) => point <= 15.3));
    expect(withoutAmenities.slice(withoutAmenities.indexOf(15.3)).map(near)).toEqual([15.3, 16.3, 17.3, 18.3, 19.3, 24.3, 25.3]);
  });

  it("ends a screen sooner when the last section is switched off, and never takes out the opening screen", () => {
    expect(sxsStageLength(["contact"])).toBeCloseTo(30.3, 10);
    expect(liveSnapPoints(15, ["contact"]).at(-1)).toBeCloseTo(30.3, 10);
    expect(sxsStageLength(["home"])).toBeCloseTo(SXS_STAGE_END, 10);
    expect(sxsDesignedProgress(0.5, ["home", "contact"])).toBe(0.5);
  });

  it("takes several out at once", () => {
    const hidden = ["about-sevenxseven", "gallery", "payment-plan"];
    expect(sxsStageLength(hidden)).toBeCloseTo(31.3 - 2 - 6.5 - 6, 10);
    // The interiors (designed from 3) begin right after the opening screen; architecture (designed 14.3) stands at 5.8.
    expect(sxsDesignedProgress(1, hidden)).toBe(3);
    expect(sxsLiveProgress(14.3, hidden)).toBeCloseTo(5.8, 10);
  });
});

describe("the building of the opening screen", () => {
  it("is shown until the editor switches it off", () => {
    expect(sxsHeroBuilding(undefined)).toBe(true);
    expect(sxsHeroBuilding({ eyebrow: "Meydan Horizon" })).toBe(true);
    expect(sxsHeroBuilding({ building: false })).toBe(false);
    expect(sxsHeroBuilding({ building: true })).toBe(true);
  });
});

describe("the floor plans as the editor leaves them (22 Dec 2026)", () => {
  const sample = sxsDefaults.floorplans.plans as Record<FloorPlanKey, SxsFloorPlan>;
  const layout = (tab: FloorPlanKey, changes: Partial<SxsFloorPlan> = {}): SxsFloorPlan => ({ ...sample[tab], image: "/plan.jpg", alt: "plan", title: "type a", unit: "unit", ...changes });

  it("gives a record's layouts back as they are stored: nothing is filled in and nothing is left out", () => {
    const layouts = { one: [layout("one", { legend: [] })], two: [layout("two"), layout("two", { legend: [["01", "x", ""]] })], three: [], penthouse: [layout("penthouse")] };
    // Saved as edited: an emptied tab is a tab with no layout.
    expect(readFloorPlanLayouts({ layouts, asEdited: true })).toEqual(layouts);
    // The designed lists (nothing saved) are read as they are.
    expect(readFloorPlanLayouts(sxsDefaults.floorplans)).toEqual(sxsDefaults.floorplans.layouts);
  });

  it("keeps the areas and the legend a record saved before that day holds: nothing disappears until the client clears the boxes", () => {
    // What production held on 11 Dec 2026: the client's pictures and names, and under every layout the designed areas and legend.
    const layouts = {
      one: [layout("one", { title: "02 Series", unit: "1 Bedroom Apartment" })],
      two: Array.from({ length: 9 }, (_, index) => layout("two", { image: `/2-${index}.jpg` })),
      three: [layout("three"), layout("three", { title: "type b", legend: [] })],
      penthouse: [layout("penthouse")],
    };
    expect(readFloorPlanLayouts({ layouts })).toEqual(layouts);
  });

  it("has nothing for a tab whose saved list is no list of objects, and a list saved before that day only while it holds something", () => {
    expect(readFloorPlanLayouts({ layouts: { one: "x" } }).one).toBeUndefined();
    expect(readFloorPlanLayouts({}).one).toBeUndefined();
    // An emptied tab, saved by the editor of before: the page shows the tab's own plan, as it always did.
    expect(readFloorPlanLayouts({ layouts: { one: [] } }).one).toBeUndefined();
    expect(readFloorPlanLayouts({ layouts: { two: [layout("two"), null] } }).two).toBeUndefined();
  });

  it("has a legend under a plan only while one of its rows says something, so that an emptied legend has no heading (the user's word of 23 Dec 2026)", () => {
    expect(floorPlanHasLegend(sample.three)).toBe(true);
    expect(floorPlanHasLegend({ legend: [["01", "kitchen", "open plan"]] })).toBe(true);
    // A row that says only its size is a row; the penthouse as designed has none.
    expect(floorPlanHasLegend({ legend: [["", "", "3 x 4"]] })).toBe(true);
    expect(floorPlanHasLegend(sample.penthouse)).toBe(false);
    expect(floorPlanHasLegend({ legend: [] })).toBe(false);
    // Rows whose every box is empty are no legend, as the page draws nothing in them.
    expect(floorPlanHasLegend({ legend: [["", "", ""], [" ", "", ""]] })).toBe(false);
    expect(floorPlanHasLegend({ legend: [{ number: " ", name: "", size: "" }] })).toBe(false);
    expect(floorPlanHasLegend({ legend: [{ number: "01", name: "kitchen", size: "" }] })).toBe(true);
    expect(floorPlanHasLegend({})).toBe(false);
    expect(floorPlanHasLegend(undefined)).toBe(false);
  });
});

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { amenitiesFromForm, floorPlanFromForm, floorPlanLayoutsFromForm, floorPlansContent, interiorImagesContent, interiorImagesFromForm, sxsFormProblem } from "./sxs-form";
import { designedInteriors, MAX_AMENITIES, MIN_INTERIOR_IMAGES, readFloorPlanLayouts, type SxsAmenity } from "./sxs-content";
import { sxsDefaults } from "./sxs-defaults";

// What the seven x seven editor posts (client feedback of 18 Dec 2026): the
// interiors pictures as one ordered list, the amenities with their icons, and
// what has to be put right before the page can be saved.

const form = (fields: Record<string, string>) => {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) formData.set(name, value);
  return formData;
};
const pictures = (count: number) => Array.from({ length: count }, (_, index) => ({ src: `/p${index + 1}.png`, alt: `Picture ${index + 1}`, caption: index === 2 ? "A caption" : "" }));
const amenity = (label: string, extra: Record<string, string> = {}) => ({ src: `/${label.toLowerCase()}.png`, alt: `${label} picture`, label, caption: "", ...extra });

describe("the interiors pictures the editor posts", () => {
  it("are its one list, in order, with each picture's description and caption; an entry without a picture is skipped", () => {
    const posted = [...pictures(4), { src: "  ", alt: "No picture", caption: "" }, { src: " /fifth.png ", alt: "Fifth", caption: " Fifth line " }];
    expect(interiorImagesFromForm(form({ interiorImagesJson: JSON.stringify(posted) }))).toEqual([...pictures(4), { src: "/fifth.png", alt: "Fifth", caption: "Fifth line" }]);
    expect(interiorImagesFromForm(form({ interiorImagesJson: "not json" }))).toEqual(interiorImagesFromForm(form({})));
  });

  it("a form saved before the list existed (a version restored) is read in the order the page showed it", () => {
    const designed = designedInteriors();
    const older = form({ apartmentOne: "/one.png", apartmentTwo: "", apartmentTen: "/ten.png", apartmentGalleryJson: JSON.stringify([{ src: "/3.png", alt: "three" }, { src: "", alt: "no picture" }]) });
    expect(interiorImagesFromForm(older)).toEqual([
      { src: "/one.png", alt: "", caption: "" },
      { src: designed[1].src, alt: "", caption: "" },
      { src: "/3.png", alt: "three", caption: "" },
      { src: "/ten.png", alt: "", caption: "" },
    ]);
    // Nothing saved at all is the designed section.
    expect(interiorImagesFromForm(form({ apartmentGalleryJson: "[]" }))).toEqual(designed);
  });

  it("are stored as the list, and as the three pictures and the list an older page reads", () => {
    const stored = interiorImagesContent(form({ interiorImagesJson: JSON.stringify(pictures(4)) }));
    expect(stored.imageOne).toBe("/p1.png");
    expect(stored.imageTwo).toBe("/p2.png");
    expect(stored.imageTen).toBe("/p4.png");
    expect(stored.gallery).toEqual([{ src: "/p3.png", alt: "Picture 3" }]);
    expect(stored.images).toEqual(pictures(4));
    // With too few for a closing picture there is none stored, and nothing throws.
    const two = interiorImagesContent(form({ interiorImagesJson: JSON.stringify(pictures(2)) }));
    expect(two.imageTen).toBe("");
    expect(two.gallery).toEqual([]);
  });
});

describe("the amenities the editor posts", () => {
  const designed = sxsDefaults.amenities.items as SxsAmenity[];

  it("keep the icon chosen, and give one to every other entry: its designed name's, or its place's", () => {
    const posted = [
      amenity("Residents lounge", { icon: "dog" }),
      amenity("Pool View deck"),
      amenity("An editor's amenity"),
      { src: "/none.png", alt: "", label: "  Untrimmed name  ", caption: "  A caption  ", icon: "not an icon" },
    ];
    expect(amenitiesFromForm(form({ amenityJson: JSON.stringify(posted) }))).toEqual([
      amenity("Residents lounge", { icon: "dog" }),
      amenity("Pool View deck", { icon: "sun" }),
      amenity("An editor's amenity", { icon: designed[2].icon }),
      { src: "/none.png", alt: "", label: "Untrimmed name", caption: "A caption", icon: designed[3].icon },
    ]);
    expect(amenitiesFromForm(form({ amenityJson: "not json" }))).toEqual([]);
  });
});

describe("what has to be put right before the landing page can be saved", () => {
  const good = () => form({ interiorImagesJson: JSON.stringify(pictures(3)), amenityJson: JSON.stringify([amenity("Spa changing suites")]) });

  it("nothing, when the lists are in order; an empty amenities list is the designed one, as it always was", () => {
    expect(sxsFormProblem(good())).toBe("");
    expect(sxsFormProblem(form({ interiorImagesJson: JSON.stringify(pictures(3)), amenityJson: "[]" }))).toBe("");
    expect(sxsFormProblem(form({ apartmentOne: "/one.png", apartmentTwo: "/two.png", apartmentTen: "/ten.png" }))).toBe("");
  });

  it(`the interiors list has at least ${MIN_INTERIOR_IMAGES} pictures`, () => {
    expect(sxsFormProblem(form({ interiorImagesJson: JSON.stringify(pictures(2)), amenityJson: "[]" }))).toBe(
      `Interiors needs at least ${MIN_INTERIOR_IMAGES} pictures (2 are there now): the first two open the section side by side and the last one closes it.`,
    );
    expect(sxsFormProblem(form({ interiorImagesJson: JSON.stringify(pictures(1)), amenityJson: "[]" }))).toMatch("(1 is there now)");
    expect(sxsFormProblem(form({ interiorImagesJson: "[]", amenityJson: "[]" }))).toMatch("(0 are there now)");
  });

  it(`the amenities list holds up to ${MAX_AMENITIES}`, () => {
    const many = Array.from({ length: MAX_AMENITIES + 1 }, (_, index) => amenity(`Amenity ${index + 1}`));
    expect(sxsFormProblem(form({ interiorImagesJson: JSON.stringify(pictures(3)), amenityJson: JSON.stringify(many.slice(0, -1)) }))).toBe("");
    expect(sxsFormProblem(form({ interiorImagesJson: JSON.stringify(pictures(3)), amenityJson: JSON.stringify(many) }))).toBe(
      `The amenities list has ${MAX_AMENITIES + 1} entries and can hold up to ${MAX_AMENITIES}: the panel on a laptop screen has room for six rows of three.`,
    );
  });

  it("an amenity has both a picture and a name: the message says which one", () => {
    const base = [amenity("Residents lounge"), amenity("Residential lobby")];
    expect(sxsFormProblem(form({ amenityJson: JSON.stringify([...base, { src: "", alt: "", label: "Spa changing suites", caption: "" }]) }))).toBe(
      "Amenity 3 (Spa changing suites) needs both a picture and a name: it is not shown without them.",
    );
    expect(sxsFormProblem(form({ amenityJson: JSON.stringify([...base, { src: "/x.png", alt: "X", label: "  ", caption: "" }]) }))).toBe(
      "Amenity 3 needs both a picture and a name: it is not shown without them.",
    );
  });
});

describe("the landing page's editor and its save", () => {
  const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
  const editor = source("src/app/admin/(dashboard)/seven-x-seven/sxs-form.tsx");
  const save = source("src/app/admin/(dashboard)/seven-x-seven/actions.ts") + source("src/lib/sxs-form.ts");
  const named = [...editor.matchAll(/name="([^"]+)"/g)].map((match) => match[1]);

  it("every box the editor names is read by the save", () => {
    expect(named.length).toBeGreaterThan(40);
    for (const name of named) expect(save, name).toContain(`"${name}"`);
  });

  it("holds the fields the client asked for on 18 Dec 2026", () => {
    for (const name of ["aboutCtaUrl", "aboutFactLabel", "aboutFactText", "ctaSecondary", "apartmentsCtaLabel", "apartmentsCtaUrl", "interiorImagesJson", "exteriorCtaLabel", "exteriorCtaUrl", "exteriorNote", "amenitiesEyebrow", "amenityJson", "heroLogo"]) {
      expect(named, name).toContain(name);
    }
    // The three pictures and the list the editor had before are gone from it: one list now.
    for (const name of ["apartmentOne", "apartmentTwo", "apartmentTen", "apartmentGalleryJson"]) expect(named, name).not.toContain(name);
  });

  it("refuses to save a list that is too short, too long or unfinished, and says so above the form", () => {
    expect(save).toMatch(/const problem = sxsFormProblem\(formData\);\s+if \(problem\) return \{ error: problem \};/);
    expect(editor).toContain("{state.error ? <p className=\"cms-error\">{state.error}</p> : null}");
  });

  it("offers the page's sections to its link boxes, and locks them on a translation tab", () => {
    // The residences, Interiors, Gallery and architecture, and since 23 Dec 2026 Community and Payment plan.
    expect(editor.match(/list=\{SECTION_LINKS\}/g)?.length).toBe(5);
    expect(editor).toContain("<datalist id={SECTION_LINKS}>");
    const fields = source("src/components/admin/translation-fields.ts");
    for (const name of ["aboutCtaUrl", "apartmentsCtaUrl", "exteriorCtaUrl", "communityCtaUrl", "paymentCtaUrl", "contactBackground", "mapImage", "desktopMap"]) {
      expect(fields, name).not.toContain(`"${name}"`);
    }
    for (const name of ["apartmentsCtaLabel", "exteriorCtaLabel", "exteriorNote", "aboutFactLabel", "aboutFactText", "amenitiesEyebrow", "communityCtaLabel", "paymentCtaLabel", "contactBackgroundAlt"]) {
      expect(fields, name).toContain(`"${name}"`);
    }
  });

  it("keeps today's buttons and contact background where the new boxes of 23 Dec 2026 are left empty", () => {
    const page = source("src/components/public/sxs/SevenXSevenFresh.tsx");
    const shared = source("src/components/public/sxs/SectionCta.tsx");
    for (const name of ["communityCtaLabel", "communityCtaUrl", "paymentCtaLabel", "paymentCtaUrl", "contactBackground", "contactBackgroundAlt"]) expect(named, name).toContain(name);
    // The designed values of the new boxes are empty, so an old record and a fresh one read the same.
    for (const value of [sxsDefaults.community.ctaLabel, sxsDefaults.community.ctaUrl, sxsDefaults.payment.ctaLabel, sxsDefaults.payment.ctaUrl, sxsDefaults.footer.background, sxsDefaults.footer.alt]) expect(value).toBe("");
    // An empty text box reads the page's main button's text; an empty link box is the registration form.
    expect(page).toContain('const communityCtaLabel = text("community", "ctaLabel", primaryCta);');
    expect(page).toContain('const paymentCtaLabel = text("payment", "ctaLabel", primaryCta);');
    expect(page).toContain('const target = ctaTarget(saved, "", sectionIds);');
    expect(shared).toContain('if (!target) return <button className={className} type="button" onClick={openForm}>{label}</button>;');
    // An empty picture box keeps the picture the contact section shows today, on a computer and on a phone.
    expect(page).toContain('src={media("footer", "background", media("exterior", "media", "/assets/hero/seven-x-seven-facade-evening.webp"))}');
    expect(page).toContain('contactBackground={media("footer", "background", "/assets/hero/seven-x-seven-facade-evening.webp")}');
    expect(source("src/components/public/sxs/MobilePublicSite.tsx")).toContain('<img className="mobile-contact-bg" src={props.contactBackground} alt="" />');
  });

  it("gives the location section its map on a computer (23 Dec 2026): the editor's Desktop map box, and the designed wide map while it is empty", () => {
    const page = source("src/components/public/sxs/SevenXSevenFresh.tsx").replace(/\r\n/g, "\n");
    const styles = source("src/app/(sxs-page)/sxs.css").replace(/\r\n/g, "\n");
    expect(named).toContain("desktopMap");
    // A record saved before today has no desktopMap: the page reads the designed wide map, which is in the site's files.
    expect(sxsDefaults.brand.desktopMap).toBe("/assets/maps/bukadra-dubai-regional-clean-light.webp");
    expect(existsSync(join(process.cwd(), "public/assets/maps/bukadra-dubai-regional-clean-light.webp"))).toBe(true);
    expect(page).toContain('const desktopMapImage = media("brand", "desktopMap", "/assets/maps/bukadra-dubai-regional-clean-light.webp");');
    expect(page).toContain('<div className="distance-map">');
    expect(page).toContain('<div className="distance-map-marker"><span><img src={markBlack} alt="" /></span><strong>seven x seven residences</strong></div>');
    // The phone's map is as it was.
    expect(source("src/components/public/sxs/MobilePublicSite.tsx")).toContain('src={props.mapImage ?? "/assets/maps/mobile-driving-distances.png"}');
    // The map begins where the copy column ends, at each width the copy column is given.
    expect(styles).toMatch(/\.distance-map \{\s+position: absolute;\s+top: 0;\s+right: 0;\s+bottom: 0;\s+left: min\(780px, 62vw\);/);
    expect(styles).toMatch(/\.distance-map \{\s+left: min\(640px, 58vw\);\s+\}/);
    expect(styles).toMatch(/\.distance-map \{\s+left: calc\(\(100vw - 1920px\) \/ 2 \+ 780px\);\s+\}/);
    // A picture is cut to fit and stays centred, so the marker at the centre of the panel is at the centre of the picture.
    expect(styles).toMatch(/\.distance-map > img \{\s+display: block;\s+width: 100%;\s+height: 100%;\s+object-fit: cover;\s+\}/);
  });
});

// ── Client feedback of 22 Dec 2026: the floor plans ──────────────────────────

describe("the floor plans the editor posts", () => {
  const plan = (extra: Record<string, unknown> = {}) => ({ image: "/plan.jpg", alt: "plan", title: "type a", unit: "2 bhk", totalSqft: "", totalSqm: "  ", suiteSqft: "", suiteSqm: "", balconySqft: " 266 sqft ", balconySqm: "", legend: [{ number: "", name: "", size: "" }], ...extra });
  const cleared = { totalSqft: "", totalSqm: "", suiteSqft: "", suiteSqm: "", balconySqm: "", legend: [] };

  it("keeps every box as it stands: a cleared area stays cleared, and a legend with no row stays empty", () => {
    expect(floorPlanFromForm(plan())).toEqual({ image: "/plan.jpg", alt: "plan", title: "type a", unit: "2 bhk", balconySqft: "266 sqft", ...cleared });
    expect(floorPlanFromForm(plan({ legend: [{ number: " 01 ", name: "kitchen", size: "open plan" }] })).legend).toEqual([["01", "kitchen", "open plan"]]);
    expect(floorPlanFromForm("not a plan")).toEqual({ image: "", alt: "", title: "", unit: "", ...cleared, balconySqft: "" });
  });

  it("reads a tab with no layout as a tab with none, and a draft from before the lists as one layout", () => {
    const layouts = floorPlanLayoutsFromForm(form({ plansJson: JSON.stringify({ one: [], two: [plan({ title: "type b" })], three: plan(), penthouse: "not a plan" }) }));
    expect(layouts.one).toEqual([]);
    expect(layouts.two.map((item) => item.title)).toEqual(["type b"]);
    expect(layouts.three).toHaveLength(1);
    expect(layouts.penthouse[0].image).toBe("");
  });

  it("is stored with each tab's first layout under the tab's own plan, and with the mark that it is stored as edited", () => {
    const stored = floorPlansContent(form({ plansJson: JSON.stringify({ one: [plan({ title: "02 Series" })], two: [], three: [], penthouse: [] }) }));
    expect(stored.asEdited).toBe(true);
    expect(stored.plans.one.title).toBe("02 Series");
    expect(stored.layouts.one).toHaveLength(1);
    // A tab with no layout keeps the designed plan there, for a page that reads no lists.
    expect(stored.plans.two).toEqual((sxsDefaults.floorplans.plans as Record<string, unknown>).two);
    // A page reads back exactly what was stored, an emptied tab included.
    expect(readFloorPlanLayouts(stored)).toEqual(stored.layouts);
  });
});

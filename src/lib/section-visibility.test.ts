import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { developmentSections, hiddenFromForm, isFixedSectionPage, pageSections, parseHiddenSections, sectionFilter } from "./section-visibility";
import { sxsStages, sxsVideoSection } from "./sxs-content";

describe("section visibility", () => {
  it("shows every section when nothing is saved", () => {
    const shown = sectionFilter(undefined);
    expect(pageSections.home.every((section) => shown(section.id))).toBe(true);
    expect(parseHiddenSections(null)).toEqual({});
  });

  it("hides only the listed sections", () => {
    const shown = sectionFilter(["news", "numbers"]);
    expect(shown("news")).toBe(false);
    expect(shown("numbers")).toBe(false);
    expect(shown("hero")).toBe(true);
  });

  it("reads unticked boxes as hidden", () => {
    const form = new FormData();
    for (const section of pageSections.contact) if (section.id !== "form") form.set(`show:${section.id}`, "on");
    expect(hiddenFromForm(form, pageSections.contact)).toEqual(["form"]);
  });

  it("drops malformed saved values", () => {
    expect(parseHiddenSections({ home: ["hero", "hero", 3, ""], about: "x", news: [] })).toEqual({ home: ["hero"] });
    expect(parseHiddenSections(["home"])).toEqual({});
  });

  it("lists a development's own sections by id", () => {
    const sections = developmentSections([{ id: "abc", title: "Amenities" }], true).map((section) => section.id);
    expect(sections).toEqual(["hero", "overview", "module:abc", "calculator"]);
    expect(developmentSections([], false).map((section) => section.id)).toEqual(["calculator"]);
  });

  it("uses unique ids per page", () => {
    for (const sections of Object.values(pageSections)) {
      const ids = sections.map((section) => section.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("offers the landing page its opening screen, the film after it and every stretch of its scroll, by the id of its element (22 Dec and 23 Dec 2026)", () => {
    expect(pageSections["seven-x-seven"].map((section) => section.id)).toEqual(["home", sxsVideoSection, ...sxsStages.slice(1).map((stage) => stage.id)]);
    // Its editor is where the panel is, and the save can find the page.
    expect(isFixedSectionPage("seven-x-seven")).toBe(true);
    const editor = readFileSync(join(process.cwd(), "src/app/admin/(dashboard)/seven-x-seven/page.tsx"), "utf8");
    expect(editor).toContain('<SectionVisibilityPanel page="seven-x-seven"');
    const page = readFileSync(join(process.cwd(), "src/app/(sxs-page)/seven-x-seven/page.tsx"), "utf8");
    expect(page).toContain('loadHiddenSections("seven-x-seven")');
  });

  // The user's word of 23 Dec 2026: the opening screen and the film after it can be switched off too.
  it("has the opening screen and the film drawn on a computer and on a phone only while they are on", () => {
    const computer = readFileSync(join(process.cwd(), "src/components/public/sxs/SevenXSevenFresh.tsx"), "utf8");
    expect(computer).toContain('{shown("home") ? <>');
    expect(computer).toContain("{shown(sxsVideoSection) ? <>");
    // Nothing is kept back from the list of what is hidden any more.
    expect(computer).not.toContain('filter((id) => id !== "home")');
    const phone = readFileSync(join(process.cwd(), "src/components/public/sxs/MobilePublicSite.tsx"), "utf8");
    expect(phone).toContain('{shown("home") ? <section className="mobile-hero');
    expect(phone).toContain('{shown("video") ? <section className="mobile-video-fold');
  });
});

import { describe, expect, it } from "vitest";
import { isAddress, ctaTarget } from "./cta-link";

// A button whose link the editor can change (the landing page's three, the
// button at the end of an article): a section of the page it is on, or an
// address. Anything else would lead a visitor nowhere, so it is the designed
// section.

const sections = ["home", "about-sevenxseven", "apartments", "floor-plans", "contact"] as const;

describe("what counts as an address", () => {
  it("a page of the site, or another site", () => {
    expect(isAddress("/contact")).toBe(true);
    expect(isAddress("https://kpd.ae/developments")).toBe(true);
    expect(isAddress("HTTP://example.com")).toBe(true);
  });

  it("not a protocol-relative address, a bare path, a script or a mail link", () => {
    for (const value of ["//evil.example", "contact", "javascript:alert(1)", "mailto:info@example.com", "#contact", "", " tel:100"]) {
      expect(isAddress(value), value).toBe(false);
    }
  });
});

describe("where an edited button leads", () => {
  it("a blank link is the section it was designed for", () => {
    expect(ctaTarget("", "apartments", sections)).toEqual({ kind: "section", id: "apartments" });
    expect(ctaTarget("   ", "apartments", sections)).toEqual({ kind: "section", id: "apartments" });
    expect(ctaTarget(undefined, "apartments", sections)).toEqual({ kind: "section", id: "apartments" });
    expect(ctaTarget(42, "apartments", sections)).toEqual({ kind: "section", id: "apartments" });
  });

  it("a section of the page, written with or without its hash, and a section the menu lists besides the designed ones", () => {
    expect(ctaTarget("#floor-plans", "apartments", sections)).toEqual({ kind: "section", id: "floor-plans" });
    expect(ctaTarget(" #contact ", "apartments", sections)).toEqual({ kind: "section", id: "contact" });
    expect(ctaTarget("#an-editors-section", "apartments", [...sections, "an-editors-section"])).toEqual({ kind: "section", id: "an-editors-section" });
  });

  it("a section that is not on the page is the designed one, and so is anything that is not an address", () => {
    expect(ctaTarget("#nowhere", "apartments", sections)).toEqual({ kind: "section", id: "apartments" });
    expect(ctaTarget("javascript:alert(1)", "apartments", sections)).toEqual({ kind: "section", id: "apartments" });
    expect(ctaTarget("mailto:info@example.com", "apartments", sections)).toEqual({ kind: "section", id: "apartments" });
  });

  it("an address: a page of the site in the same tab, another site in a new one", () => {
    expect(ctaTarget("/contact", "apartments", sections)).toEqual({ kind: "link", href: "/contact", external: false });
    expect(ctaTarget(" https://kpd.ae/developments ", "apartments", sections)).toEqual({ kind: "link", href: "https://kpd.ae/developments", external: true });
  });
});

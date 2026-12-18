import { describe, expect, it } from "vitest";
import { AMENITY_ICONS, AMENITY_ICON_LABELS, AMENITY_ICON_NAMES, amenityIcon, type AmenityIconName } from "./sxs-amenity-icons";
import { sxsDefaults } from "./sxs-defaults";
import type { SxsAmenity } from "./sxs-content";

// One amenity of the landing page is one entry of the CMS list, with its own
// icon (18 Dec 2026). Until then the grid was a fixed list of fifteen with an
// icon each, so an amenity the client added never reached the grid and moving
// one left its icon in place.

const designed = sxsDefaults.amenities.items as SxsAmenity[];
const designedIcons = designed.map((item) => item.icon);
/// The client's list as it stood on 11 Dec 2026: the designed fifteen and a sixteenth of their own, saved without icons.
const clientList = [...designed, { src: "/pool-view.jpg", alt: "seven x seven pool view deck", label: "Pool View deck", caption: "", icon: "" }];

describe("the icon of an amenity on the landing page", () => {
  it("is the one saved with it, wherever the amenity stands in the list", () => {
    expect(amenityIcon("dog", "Residents lounge", 0)).toBe("dog");
    expect(amenityIcon("dog", "Residents lounge", 14)).toBe("dog");
  });

  it("the designed fifteen each have another icon than their neighbour", () => {
    expect(new Set(designedIcons).size).toBe(15);
    for (const icon of designedIcons) expect(AMENITY_ICONS, icon).toHaveProperty(icon);
  });

  it("for the list the client saved without icons, the one each name is designed with, in its order", () => {
    expect(clientList.map((item, index) => amenityIcon(item.icon, item.label, index))).toEqual([...designedIcons, "sun"]);
  });

  it("stays with the amenity when it is moved, instead of staying with its place", () => {
    const moved = [clientList[15], clientList[7], ...clientList.filter((_, index) => index !== 15 && index !== 7)];
    expect(amenityIcon(undefined, moved[0].label, 0)).toBe("sun");
    expect(amenityIcon(undefined, moved[1].label, 1)).toBe("yoga");
    expect(amenityIcon(undefined, moved[2].label, 2)).toBe("couch");
  });

  it("for an amenity of the editor's own, the one of its place in the list, as the page showed until now", () => {
    expect(amenityIcon(undefined, "An editor's amenity", 3)).toBe("shower");
    expect(amenityIcon("not an icon", "An editor's amenity", 3)).toBe("shower");
    // Past the designed fifteen the place starts again, as it did.
    expect(amenityIcon(undefined, "An editor's amenity", 16)).toBe("building");
    expect(amenityIcon(undefined, "", 0)).toBe("couch");
  });

  it("every icon is in the editor's menu once, with a name of its own", () => {
    const names = Object.keys(AMENITY_ICONS) as AmenityIconName[];
    expect(AMENITY_ICON_NAMES.length).toBe(names.length);
    expect(new Set(AMENITY_ICON_NAMES).size).toBe(names.length);
    for (const name of names) {
      expect(AMENITY_ICONS[name]).toBeTypeOf("function");
      expect(AMENITY_ICON_LABELS[name]?.trim(), name).not.toBe("");
    }
    // The designed fifteen come first, in the order of the list.
    expect(AMENITY_ICON_NAMES.slice(0, 15)).toEqual(designedIcons);
  });
});

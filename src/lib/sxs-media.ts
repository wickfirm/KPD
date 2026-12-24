// ─────────────────────────────────────────────────────────────────────────────
// The landing page's designed pictures and floor plans, how the page reads a picture's
// address, and every picture and video it shows (23 Dec 2026). The page component
// (src/components/public/sxs/SevenXSevenFresh.tsx) and the editor's list of the page's
// pictures read them from here, so they cannot drift apart.
// ─────────────────────────────────────────────────────────────────────────────

import { applySxsMediaMap, designedInteriors, readAmenities, readFloorPlanLayouts, readFloorPlans, readInteriorImages, sxsHeroBuilding, sxsVideoSection, type SxsAmenity, type SxsContent, type SxsSectionKey } from "./sxs-content";
import { sxsDefaults } from "./sxs-defaults";
export const heroGallery = [
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(1).png", alt: "seven x seven residents lounge", position: "62% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(2).png", alt: "seven x seven residential lobby", position: "64% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(7).png", alt: "seven x seven fitness suite", position: "68% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(8).png", alt: "seven x seven yoga studio", position: "66% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(11).png", alt: "seven x seven pool terrace", position: "64% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(13).png", alt: "seven x seven outdoor wellness terrace", position: "68% 50%" }
];

export const galleryImages = [
  { src: "/assets/sxs%20exterior/1.png", alt: "seven x seven illuminated facade at dusk" },
  { src: "/assets/sxs%20exterior/2.png", alt: "seven x seven landscaped arrival" },
  { src: "/assets/sxs%20exterior/3.png", alt: "seven x seven tower and podium architecture" },
  { src: "/assets/sxs%20exterior/4.png", alt: "seven x seven residential exterior" },
  { src: "/assets/sxs%20exterior/5.png", alt: "seven x seven exterior detail" }
];

/// The designed amenities, as the list in the CMS holds them
/// (src/lib/sxs-defaults.ts): what the page shows while that list says
/// nothing. Until 18 Dec 2026 the grid under the heading was a fixed list of
/// fifteen written here, with an icon each; the list in the CMS is the grid now.
export const designedAmenities = applySxsMediaMap(sxsDefaults.amenities.items as SxsAmenity[]);

export const communitySlides = [
  {
    src: "/assets/hero/about-building-cleanup.png",
    alt: "seven x seven within a green residential landscape"
  },
  {
    src: "/assets/hero/tower-sunset.webp",
    alt: "seven x seven at sunset within Meydan Horizon"
  },
  {
    src: "/assets/hero/seven-x-seven-facade-evening.webp",
    alt: "seven x seven evening facade and community setting"
  }
];

export const renderedFloorPlanImage = "/assets/plans/rendered-floorplan.png";

export const defaultFloorPlans = {
  one: {
    image: renderedFloorPlanImage,
    alt: "Rendered one bedroom residence floor plan",
    title: "one-bedroom residences",
    unit: "1 bhk apartment",
    totalSqft: "858 sqft",
    totalSqm: "79.79 sqm",
    suiteSqft: "709 sqft",
    suiteSqm: "65.84 sqm",
    balconySqft: "150 sqft",
    balconySqm: "13.95 sqm",
    legend: [
      ["01", "guest toilet", "1.95m x 4.66m"],
      ["02", "kitchen", "open plan"],
      ["03", "living & dining area", "7.60m x 3.90m"],
      ["04", "master bedroom", "5.45m x 4.03m"],
      ["05", "balcony", "-"]
    ]
  },
  two: {
    image: renderedFloorPlanImage,
    alt: "Rendered two bedroom residence floor plan",
    title: "two-bedroom residences",
    unit: "2 bhk apartment",
    totalSqft: "1279 sqft",
    totalSqm: "118.84 sqm",
    suiteSqft: "1014 sqft",
    suiteSqm: "94.17 sqm",
    balconySqft: "266 sqft",
    balconySqm: "24.67 sqm",
    legend: [
      ["01", "powder room", "1.95m x 1.69m"],
      ["02", "kitchen", "4.05m x 2.25m"],
      ["03", "living & dining area", "4.05m x 7.40m"],
      ["04", "bedroom 2", "4.20m x 4.09m"],
      ["05", "bathroom 2", "1.90m x 2.20m"]
    ]
  },
  three: {
    image: renderedFloorPlanImage,
    alt: "Rendered three bedroom residence floor plan",
    title: "three-bedroom residences",
    unit: "3 bhk apartment",
    totalSqft: "2560 sqft",
    totalSqm: "237.83 sqm",
    suiteSqft: "1900 sqft",
    suiteSqm: "176.52 sqm",
    balconySqft: "660 sqft",
    balconySqm: "61.32 sqm",
    legend: [
      ["01", "powder room", "2.48m x 1.60m"],
      ["02", "kitchen", "3.40m x 3.90m"],
      ["03", "living & dining area", "7.65m x 3.90m"],
      ["04", "laundry", "1.40m x 1.00m"],
      ["05", "store room", "2.40m x 1.90m"]
    ]
  },
  penthouse: {
    image: "/uploads/seven-x-seven-floor-plan-previews/4-bedroom-apartment---type-ph-1.jpg",
    alt: "Rendered penthouse floor plan",
    title: "penthouse",
    unit: "4 bhk penthouse",
    totalSqft: "",
    totalSqm: "",
    suiteSqft: "",
    suiteSqm: "",
    balconySqft: "",
    balconySqm: "",
    legend: []
  }
} as const;

export type FloorPlanKey = keyof typeof defaultFloorPlans;

/// The tabs of the floor plans, as the page names them.
export const floorPlanTabLabels: Record<FloorPlanKey, string> = {
  one: "1 bedroom",
  two: "2 bedrooms",
  three: "3 bedrooms",
  penthouse: "penthouse"
};

// ─────────────────────────────────────────────────────────────────────────────
// How the page reads a picture's address, and every picture and video it shows
// (23 Dec 2026). The editor's "Pictures and videos on this page" lists them, in
// the order of the page, with each one's size in pixels and its weight.
// ─────────────────────────────────────────────────────────────────────────────

/// One picture's or one video's address as the page reads it: what the editor
/// saved where that is an address (a page of this site, or another site's), and
/// else the designed one.
export function sxsMedia(content: SxsContent, section: SxsSectionKey, key: string, fallback: string): string {
  const value = content[section]?.[key];
  return typeof value === "string" && (/^https?:\/\//i.test(value) || value.startsWith("/")) ? value : fallback;
}

export type SxsMediaSource = { src: string; alt: string; label?: string; position?: string };

/// A list of pictures as the page reads it: the saved list where there is one
/// (an item may be the address alone, or hold it under "media" or "src"), and
/// else the designed one.
export function sxsMediaItems(content: SxsContent, section: SxsSectionKey, key: string, fallback: ReadonlyArray<SxsMediaSource>): SxsMediaSource[] {
  const value = content[section]?.[key];
  if (!Array.isArray(value) || !value.length) return [...fallback];
  return value.map((item, index) => {
    if (typeof item === "string") return { ...fallback[index % fallback.length], src: item };
    const record = item && typeof item === "object" ? item as Record<string, unknown> : {};
    return {
      src: typeof record.media === "string" ? record.media : typeof record.src === "string" ? record.src : fallback[index % fallback.length].src,
      alt: typeof record.alt === "string" ? record.alt : fallback[index % fallback.length].alt,
      label: typeof record.label === "string" ? record.label : fallback[index % fallback.length].label,
      position: typeof record.position === "string" ? record.position : fallback[index % fallback.length].position,
    };
  });
}

/// One picture or video of the page, for the editor's list.
export type SxsMedium = {
  /// The group of the editor whose box holds it, named as the editor names it.
  section: string;
  /// Which picture or video of that group it is.
  label: string;
  kind: "picture" | "video";
  src: string;
  /// The designed picture of that place, where there is one and the page shows another.
  designedSrc?: string;
  /// Whether the page shows the designed file here, the box being empty.
  designed: boolean;
  /// A logo, which stands small whatever the screen.
  use?: "logo";
};

const videoAddress = /\.(?:mp4|webm|mov|m4v|ogg)(?:[?#]|$)/i;

/// A video by its address, as the page knows one: no box asks for more.
export function sxsMediaKind(src: string): SxsMedium["kind"] {
  return videoAddress.test(src) ? "video" : "picture";
}

/// Every picture and video the landing page shows with these sections switched
/// off, in the order of the page: the opening screen and its film, the sections,
/// and the brand's logos. Each address is read as the page reads it, so a box
/// the editor left empty gives the designed picture. The page draws the picture
/// of the contact section's background from two boxes (one for a computer, the
/// designed one for a phone); the list gives what a computer shows.
export function sxsPageMedia(content: SxsContent, hidden: readonly string[] = []): SxsMedium[] {
  const shown = (id: string) => !hidden.includes(id);
  const list: SxsMedium[] = [];
  // A box left empty gives the designed file, and what the page holds for it is that file's address
  // on the bucket: the designed address counts in either form.
  const designedFile = (src: string) => applySxsMediaMap(src);
  const add = (section: string, label: string, src: string | undefined, designed?: string, use?: "logo") => {
    if (!src) return;
    const isDesigned = designed !== undefined && (src === designed || src === designedFile(designed));
    list.push({ section, label, kind: sxsMediaKind(src), src, ...(designed !== undefined && !isDesigned ? { designedSrc: designedFile(designed) } : {}), designed: isDesigned, ...(use ? { use } : {}) });
  };
  const numberOf = (index: number) => (index ? ` ${index + 1}` : "");
  const listOf = <T extends { src: string }>(section: string, labelOf: (item: T, index: number, all: readonly T[]) => string, items: readonly T[], designed: readonly T[]) => {
    items.forEach((item, index) => add(section, labelOf(item, index, items), item.src, designed[Math.min(index, Math.max(designed.length - 1, 0))]?.src));
  };
  const box = (section: SxsSectionKey, key: string, fallback: string) => sxsMedia(content, section, key, fallback);
  const exteriorPicture = box("exterior", "media", "/assets/hero/seven-x-seven-facade-evening.webp");

  if (shown("home")) {
    listOf("Hero", (_item, index) => `Opening picture${numberOf(index)}`, sxsMediaItems(content, "hero", "gallery", heroGallery), heroGallery);
    if (sxsHeroBuilding(content.hero)) add("Hero", "Building of the opening", box("brand", "intro", "/assets/hero/sxs%20without%20bg.png"), "/assets/hero/sxs%20without%20bg.png");
  }
  if (shown(sxsVideoSection)) add("Hero", "Hero video", box("hero", "media", "/assets/hero/video-1788257574774.mp4"), "/assets/hero/video-1788257574774.mp4");
  if (shown("about-sevenxseven")) add("The residences", "Picture", box("about", "media", "/assets/hero/about-building-cleanup.png"), "/assets/hero/about-building-cleanup.png");
  if (shown("apartments")) {
    const designed = designedInteriors();
    readInteriorImages(content.apartments).forEach((image, index, all) => {
      const label = index === 0 ? "Opening picture, left" : index === 1 ? "Opening picture, right" : all.length >= 3 && index === all.length - 1 ? "Closing picture" : `Picture${numberOf(index)}`;
      add("Interiors", label, image.src, designed[Math.min(index, designed.length - 1)]?.src);
    });
  }
  if (shown("gallery")) listOf("Gallery and architecture", (_item, index) => `Gallery picture${numberOf(index)}`, sxsMediaItems(content, "gallery", "gallery", galleryImages), galleryImages);
  if (shown("exterior")) add("Gallery and architecture", "Architecture picture", exteriorPicture, "/assets/hero/seven-x-seven-facade-evening.webp");
  if (shown("amenities")) {
    listOf("Amenities", (_item, index, all) => (all.length > 1 ? `Amenity picture ${index + 1}` : "Amenity picture"), readAmenities(content.amenities?.items, designedAmenities), designedAmenities);
  }
  if (shown("community")) listOf("Community and location", (_item, index) => `Community picture${numberOf(index)}`, sxsMediaItems(content, "community", "slides", communitySlides), communitySlides);
  if (shown("location")) {
    add("Community and location", "Map on a computer", box("brand", "desktopMap", "/assets/maps/bukadra-dubai-regional-clean-light.webp"), "/assets/maps/bukadra-dubai-regional-clean-light.webp");
    add("Community and location", "Map on a phone", box("brand", "map", "/assets/maps/mobile-driving-distances.png"), "/assets/maps/mobile-driving-distances.png");
  }
  if (shown("floor-plans")) {
    const plans = readFloorPlans(content.floorplans?.plans, defaultFloorPlans);
    const layouts = readFloorPlanLayouts(content.floorplans);
    (Object.keys(plans) as FloorPlanKey[]).forEach((key) => {
      add("Floor plans", `${floorPlanTabLabels[key]} plan`, plans[key].image, defaultFloorPlans[key].image);
      (layouts[key] ?? []).forEach((layout, index, all) => add("Floor plans", `${floorPlanTabLabels[key]}: ${layout.title || "plan"}${all.length > 1 ? ` ${index + 1}` : ""}`, layout.image));
    });
  }
  if (shown("contact")) add("Enquiry and buttons", "Contact background picture", box("footer", "background", "") || exteriorPicture, exteriorPicture);
  const logoWhite = box("brand", "logoWhite", "/assets/brand/logo-stacked-white.png");
  add("Brand images", "Logo, white", logoWhite, "/assets/brand/logo-stacked-white.png", "logo");
  add("Brand images", "Logo, black", box("brand", "logoBlack", "/assets/brand/logo-stacked-black.png"), "/assets/brand/logo-stacked-black.png", "logo");
  add("Brand images", "Hero logo", box("brand", "heroLogo", logoWhite), logoWhite, "logo");
  add("Brand images", "White mark", box("brand", "markWhite", "/assets/brand/s-mark-white.png"), "/assets/brand/s-mark-white.png", "logo");
  add("Brand images", "Black mark", box("brand", "markBlack", "/assets/brand/s-mark-black.png"), "/assets/brand/s-mark-black.png", "logo");
  return list;
}

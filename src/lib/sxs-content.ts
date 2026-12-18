import { db } from "@/lib/db";
import { isAddress } from "@/lib/cta-link";
import { sxsDefaults } from "@/lib/sxs-defaults";
import mediaMap from "@/lib/sxs-r2-map.json";

const sectionKeys = ["navigation", "hero", "about", "manifesto", "apartments", "gallery", "exterior", "amenities", "community", "location", "floorplans", "payment", "register", "footer", "privacy", "cta", "brand", "seo"] as const;

export type SxsSectionKey = (typeof sectionKeys)[number];
export type SxsContent = Record<SxsSectionKey, Record<string, unknown>>;
export const sxsSettingKey = "sxs";
export const sxsPreviewKey = "preview:sxs";

const migratedMedia = mediaMap as Record<string, string>;

/// The residence page renders its designed copy when a section has no CMS value.
export function emptySxsContent(): SxsContent {
  return Object.fromEntries(sectionKeys.map((key) => [key, {}])) as SxsContent;
}

export function applySxsMediaMap<T>(value: T): T {
  if (typeof value === "string") return (migratedMedia[value] || value) as T;
  if (Array.isArray(value)) return value.map((item) => applySxsMediaMap(item)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, applySxsMediaMap(item)])) as T;
  }
  return value;
}

function sectionRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/// Saved fields replace the designed copy. A blank string or empty list is kept
/// so the page can fall back to the designed value for that one field.
export function mergeSxsContent(saved: unknown): SxsContent {
  const source = sectionRecord(saved);
  const merged = Object.fromEntries(sectionKeys.map((key) => [key, { ...sxsDefaults[key], ...sectionRecord(source[key]) }])) as SxsContent;
  return applySxsMediaMap(merged);
}

export async function loadSxsContent(): Promise<SxsContent> {
  const designed = applySxsMediaMap(sxsDefaults);
  try {
    const row = await db.siteSetting.findUnique({ where: { key: sxsSettingKey } });
    if (!row) {
      await db.siteSetting.create({ data: { key: sxsSettingKey, value: designed as never } }).catch(() => null);
      return designed;
    }
    return mergeSxsContent(row.value);
  } catch {
    return designed;
  }
}

export type SxsFloorPlan = {
  image: string;
  alt: string;
  title: string;
  unit: string;
  totalSqft: string;
  totalSqm: string;
  suiteSqft: string;
  suiteSqm: string;
  balconySqft: string;
  balconySqm: string;
  legend: readonly (readonly [string, string, string])[];
};

function textOf(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function legendOf(value: unknown, fallback: readonly (readonly [string, string, string])[]) {
  if (!Array.isArray(value) || !value.length) return fallback;
  const rows = value.flatMap((row) => {
    if (Array.isArray(row) && row.length >= 3) return [[String(row[0]), String(row[1]), String(row[2])] as [string, string, string]];
    if (row && typeof row === "object") {
      const record = row as Record<string, unknown>;
      return [[textOf(record.number, ""), textOf(record.name, ""), textOf(record.size, "")] as [string, string, string]];
    }
    return [];
  }).filter((row) => row[0] || row[1]);
  return rows.length ? rows : fallback;
}

export type FloorPlanKey = "one" | "two" | "three" | "penthouse";

/// A layout the client saved beside a tab's plan (its "type a" chips), as a
/// floor plan: a text that is missing or blank is an empty one, as the page
/// shows it, and its legend is read like a plan's. It stands alone, so nothing
/// is filled in for it.
export function readFloorPlanLayout(value: unknown): SxsFloorPlan {
  const row = sectionRecord(value);
  const text = (field: string) => textOf(row[field], "");
  return {
    image: text("image"),
    alt: text("alt"),
    title: text("title"),
    unit: text("unit"),
    totalSqft: text("totalSqft"),
    totalSqm: text("totalSqm"),
    suiteSqft: text("suiteSqft"),
    suiteSqm: text("suiteSqm"),
    balconySqft: text("balconySqft"),
    balconySqm: text("balconySqm"),
    legend: legendOf(row.legend, []),
  };
}

export function readFloorPlans(value: unknown, fallback: Record<FloorPlanKey, SxsFloorPlan>): Record<FloorPlanKey, SxsFloorPlan> {
  const source = sectionRecord(value);
  const one = (key: FloorPlanKey): SxsFloorPlan => {
    const row = sectionRecord(source[key]);
    const empty = fallback[key];
    return {
      image: textOf(row.image, fallback[key].image),
      alt: textOf(row.alt, fallback[key].alt),
      title: textOf(row.title, fallback[key].title),
      unit: textOf(row.unit, fallback[key].unit),
      totalSqft: textOf(row.totalSqft, fallback[key].totalSqft),
      totalSqm: textOf(row.totalSqm, fallback[key].totalSqm),
      suiteSqft: textOf(row.suiteSqft, fallback[key].suiteSqft),
      suiteSqm: textOf(row.suiteSqm, fallback[key].suiteSqm),
      balconySqft: textOf(row.balconySqft, fallback[key].balconySqft),
      balconySqm: textOf(row.balconySqm, fallback[key].balconySqm),
      legend: legendOf(row.legend, fallback[key].legend),
    };
  };
  return { one: one("one"), two: one("two"), three: one("three"), penthouse: one("penthouse") };
}

export type SxsMilestone = { percent: number; title: string; detail: string; phase: "calendar" | "construction" | "handover" };

export function readMilestones(value: unknown, fallback: readonly SxsMilestone[]) {
  if (!Array.isArray(value) || !value.length) return fallback;
  const rows = value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const percent = Number(record.percent);
    if (!Number.isFinite(percent)) return [];
    const phase = record.phase === "construction" || record.phase === "handover" ? record.phase : "calendar";
    return [{ percent, title: textOf(record.title, ""), detail: textOf(record.detail, ""), phase }];
  });
  return rows.length ? rows : fallback;
}

export type SxsPlace = { name: string; minutes: string; lat: number; lng: number; reveal: number };

export function readPlaces(value: unknown, fallback: readonly SxsPlace[]) {
  if (!Array.isArray(value) || !value.length) return fallback;
  const rows = value.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    const lat = Number(record.lat);
    const lng = Number(record.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !textOf(record.name, "")) return [];
    const reveal = Number(record.reveal);
    return [{ name: String(record.name), minutes: textOf(record.minutes, ""), lat, lng, reveal: Number.isFinite(reveal) ? reveal : Math.min(0.08 + index * 0.08, 0.92) }];
  });
  return rows.length ? rows : fallback;
}

// ── Amenities and the interiors pictures (client feedback, 18 Dec 2026) ──────

/// One amenity of the landing page as the page shows it. `caption` is the line
/// under its picture when it is not its name; `icon` the name of its icon as
/// saved, which the page and the editor settle with `amenityIcon`
/// (src/lib/sxs-amenity-icons.ts).
export type SxsAmenity = { src: string; alt: string; label: string; caption: string; icon: string };

/// The amenities, in the order the editor put them. A list that says nothing
/// (none saved, or nothing well-formed in it) is the designed one.
export function readAmenities(value: unknown, fallback: readonly SxsAmenity[]): SxsAmenity[] {
  if (!Array.isArray(value) || !value.length) return fallback as SxsAmenity[];
  const line = (text: string) => text.trim();
  const rows = value.flatMap((item) => {
    const row = sectionRecord(item);
    const src = textOf(row.src, "");
    const label = textOf(row.label, "");
    return src && label ? [{ src, alt: line(textOf(row.alt, "")), label: line(label), caption: line(textOf(row.caption, "")), icon: line(textOf(row.icon, "")) }] : [];
  });
  return rows.length ? rows : (fallback as SxsAmenity[]);
}

/// One picture of the interiors section. `alt` describes it; `caption` is a
/// line of the editor's own, shown where the layout has a caption.
export type SxsInteriorImage = { src: string; alt: string; caption: string };

/// The fewest pictures the interiors section is laid out for: two open it
/// side by side and one closes it.
export const MIN_INTERIOR_IMAGES = 3;

/// The most amenities the panel beside the pictures holds on a laptop screen
/// (six rows of three).
export const MAX_AMENITIES = 18;

/// The designed interiors pictures as the editor's list has them.
export function designedInteriors(): SxsInteriorImage[] {
  const source = sxsDefaults.apartments as unknown as Record<string, unknown>;
  const of = (item: unknown): SxsInteriorImage => {
    const row = sectionRecord(item);
    return { src: textOf(row.src, ""), alt: textOf(row.alt, ""), caption: "" };
  };
  return applySxsMediaMap([
    { src: textOf(source.imageOne, ""), alt: "", caption: "" },
    { src: textOf(source.imageTwo, ""), alt: "", caption: "" },
    ...(Array.isArray(source.gallery) ? source.gallery.map(of) : []),
    { src: textOf(source.imageTen, ""), alt: "", caption: "" },
  ]);
}

/// The interiors pictures in order: the editor's list (`images`) where one is
/// saved, and until then the three pictures and the list the editor had before
/// this change. The first two open the section side by side, the last one
/// closes it and the ones between them scroll past. A blank of the older keys
/// is the designed picture, as it always was.
export function readInteriorImages(apartments: unknown, designed: readonly SxsInteriorImage[] = designedInteriors()): SxsInteriorImage[] {
  const row = sectionRecord(apartments);
  // Only a page of the site or another site is a picture's address, as everywhere on this page.
  const address = (value: unknown) => (typeof value === "string" && isAddress(value.trim()) ? value.trim() : "");
  const of = (item: unknown): SxsInteriorImage | null => {
    // A list saved by an older editor may hold the picture's address alone.
    if (typeof item === "string") return address(item) ? { src: address(item), alt: "", caption: "" } : null;
    const record = sectionRecord(item);
    const src = address(record.src) || address(record.media);
    return src ? { src, alt: textOf(record.alt, ""), caption: textOf(record.caption, "") } : null;
  };
  const list = (value: unknown) => (Array.isArray(value) ? value.flatMap((item) => { const image = of(item); return image ? [image] : []; }) : []);
  const saved = list(row.images);
  // A list too short for the layout is not one: the pictures are read as they were before.
  if (saved.length >= MIN_INTERIOR_IMAGES) return saved;
  const listed = list(row.gallery);
  const designedAt = (index: number) => designed[index]?.src ?? "";
  return [
    { src: address(row.imageOne) || designedAt(0), alt: "", caption: "" },
    { src: address(row.imageTwo) || designedAt(1), alt: "", caption: "" },
    ...(listed.length ? listed : designed.slice(2, designed.length >= 3 ? -1 : undefined)),
    { src: address(row.imageTen) || designedAt(designed.length - 1), alt: "", caption: "" },
  ];
}

/// The editor's list as it is stored: the list itself (`images`) and the three
/// pictures and the list an older version of the page reads, so both show the
/// same pictures.
export function interiorImagesFields(images: readonly SxsInteriorImage[]) {
  const closing = images.length >= MIN_INTERIOR_IMAGES;
  return {
    images: images.map(({ src, alt, caption }) => ({ src, alt, caption })),
    imageOne: images[0]?.src ?? "",
    imageTwo: images[1]?.src ?? "",
    imageTen: closing ? images[images.length - 1].src : "",
    gallery: images.slice(2, closing ? -1 : undefined).map(({ src, alt }) => ({ src, alt })),
  };
}

/// Where the scroll comes to rest in the amenities sequence: one point per
/// amenity, spread evenly over the five screens the sequence takes. With the
/// designed fifteen these are the points the page always had.
export function amenitySnapPoints(count: number): number[] {
  if (!Number.isInteger(count) || count < 1) return [16.3];
  return Array.from({ length: count }, (_, index) => 16.3 + (count === 1 ? 0 : (index * 5) / (count - 1)));
}

/// The points the scroll settles on outside the amenities, in scroll order.
const fixedSnapPoints = [0, 1, 2, 3, 7.8, 8.8, 14.3, 15.3, 22.3, 23.3, 24.3, 25.3, 30.3, 31.3];

/// Where the scroll of the desktop page comes to rest, with `amenityCount`
/// amenities on it: the fixed points and one for each amenity.
export function scrollSnapPoints(amenityCount: number): number[] {
  return [...new Set([...fixedSnapPoints, ...amenitySnapPoints(amenityCount)])].sort((a, b) => a - b);
}

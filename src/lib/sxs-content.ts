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

// ── The sections switched off, and the scroll of the desktop page (22 Dec 2026) ──
//
// An editor hides a section under "Sections on this page" (src/lib/section-
// visibility.ts, the row "section_visibility", the page "seven-x-seven"). Its
// content stays in the editor. On a phone the page is an ordinary scroll and
// the section is simply not drawn. On a desktop the page is one long stage that
// the scroll goes through a screen at a time, in stretches of one section each,
// and the component's numbers are written against the designed timeline. A
// hidden stretch is taken out of the page: the scroll before it and after it is
// what it was, and the two helpers below move between where the scroll is on
// the page (live) and where that is in the designed numbers.

/// One stretch of the designed timeline: the section it belongs to, by the id
/// of its element on the page, and the screens it takes. A section slides in
/// over the one before it during its first screen and is whole at the end of
/// its stretch.
export type SxsStage = { id: string; from: number; to: number };

/// The end of the designed timeline, in screens.
export const SXS_STAGE_END = 31.3;

/// The film after the opening screen (the editor's "Hero video") is not a stretch of its own: it
/// comes up over the opening screen and stays behind the sections that follow. This is the id of
/// its switch under "Sections on this page" (23 Dec 2026); it is the id of no element.
export const sxsVideoSection = "video";

export const sxsStages: readonly SxsStage[] = [
  { id: "home", from: 0, to: 1 },
  { id: "about-sevenxseven", from: 1, to: 3 },
  { id: "apartments", from: 3, to: 7.8 },
  { id: "gallery", from: 7.8, to: 14.3 },
  { id: "exterior", from: 14.3, to: 15.3 },
  { id: "amenities", from: 15.3, to: 21.3 },
  { id: "community", from: 21.3, to: 22.3 },
  { id: "location", from: 22.3, to: 23.3 },
  { id: "floor-plans", from: 23.3, to: 24.3 },
  { id: "payment-plan", from: 24.3, to: 30.3 },
  { id: "contact", from: 30.3, to: SXS_STAGE_END },
];

/// The stretches that are on the page.
function shownStages(hidden: readonly string[]): readonly SxsStage[] {
  const set = new Set(hidden);
  return set.size ? sxsStages.filter((stage) => !set.has(stage.id)) : sxsStages;
}

/// Where a stretch begins on the page: the first one begins where it has come to rest when the
/// page has nothing to open on (`sxsStartsAtRest`); every other one where it was designed to.
function stretchFrom(stage: SxsStage, first: boolean, atRest: boolean): number {
  return first && atRest ? stage.from + 1 : stage.from;
}

/// Whether the page has nothing to open on: the opening screen and the film are both switched
/// off. The first stretch left is then the page's opening, and it begins where it has come to
/// rest: its arrival, one screen, is not scrolled through, as a page does not open on an empty
/// screen. With the film on and the opening screen off, the film is in place where the page
/// starts, and the next section arrives over it as it always did.
export function sxsStartsAtRest(hidden: readonly string[]): boolean {
  return hidden.includes("home") && hidden.includes(sxsVideoSection);
}

/// How many screens the page is scrolled through with these sections hidden.
export function sxsStageLength(hidden: readonly string[]): number {
  const atRest = sxsStartsAtRest(hidden);
  return shownStages(hidden).reduce((sum, stage, index) => sum + (stage.to - stretchFrom(stage, index === 0, atRest)), 0);
}

/// A position is "at" a boundary when it is within a billionth of a screen of
/// it: the stretches are tenths of a screen, and adding tenths drifts by a few
/// millionths of a pixel.
const AT = 1e-9;

/// Where the scroll is in the designed numbers, from where it is on the page.
/// With nothing hidden the two are the same value.
export function sxsDesignedProgress(live: number, hidden: readonly string[]): number {
  const stages = shownStages(hidden);
  if (stages === sxsStages || !stages.length) return live;
  const atRest = sxsStartsAtRest(hidden);
  // Where the current stretch begins on the page.
  let liveStart = 0;
  for (const [index, stage] of stages.entries()) {
    const from = stretchFrom(stage, index === 0, atRest);
    const length = stage.to - from;
    if (live <= liveStart + AT) return from;
    if (live < liveStart + length - AT || index === stages.length - 1) return from + Math.min(live - liveStart, length);
    liveStart += length;
  }
  return SXS_STAGE_END;
}

/// The other way round: a point of the designed numbers (a resting point, a
/// menu entry) as a position on the page. A point inside a hidden stretch is
/// the place where that stretch would have stood.
export function sxsLiveProgress(designed: number, hidden: readonly string[]): number {
  if (!hidden.length) return designed;
  const atRest = sxsStartsAtRest(hidden);
  let liveStart = 0;
  for (const [index, stage] of shownStages(hidden).entries()) {
    const from = stretchFrom(stage, index === 0, atRest);
    if (designed < stage.to - AT) return liveStart + Math.max(designed - from, 0);
    liveStart += stage.to - from;
  }
  return liveStart;
}

/// The resting points of the desktop page as it is with these sections hidden:
/// the designed ones, moved, with those of a hidden stretch fallen onto the
/// point just before it. With nothing hidden they are the designed ones.
export function liveSnapPoints(amenityCount: number, hidden: readonly string[]): number[] {
  const designed = scrollSnapPoints(amenityCount);
  if (!hidden.length) return designed;
  const seen = new Set<number>();
  const points: number[] = [];
  for (const point of designed.map((point) => sxsLiveProgress(point, hidden)).sort((a, b) => a - b)) {
    const key = Math.round(point * 1e6);
    if (seen.has(key)) continue;
    seen.add(key);
    points.push(point);
  }
  return points;
}

// ── The picture that closes the interiors (23 Dec 2026) ──────────────────────

/// The height the picture that closes the interiors is covered to at the very end of the section:
/// the screen's height, or the height at which a picture of this shape (its width over its
/// height) is as wide as the screen, so that none of the screen is left bare beside it. The
/// designed picture (1123 × 687) gives the height the page always had.
export function closingCoverHeight(viewportHeight: number, viewportWidth: number, ratio: number): number {
  const shape = Number.isFinite(ratio) && ratio > 0 ? ratio : 1123 / 687;
  return Math.max(viewportHeight, viewportWidth / shape);
}

// ── The hero's building image (22 Dec 2026) ──────────────────────────────────

/// Whether the building of the opening screen is shown: the picture the editor
/// keeps under "Intro image", which the opening brings in over the hero. It is
/// shown unless the editor switched it off.
export function sxsHeroBuilding(hero: unknown): boolean {
  return sectionRecord(hero).building !== false;
}

// ── Floor plans as the editor leaves them (22 Dec 2026) ──────────────────────

/// The mark of a record whose floor plans are stored as the editor left them.
export const floorPlansAsEdited = "asEdited";

/// The layouts saved beside each tab's plan, as they are stored: nothing is
/// filled in and nothing is left out, so until the editor clears a box the page
/// shows what it showed before (the user's word of 22 Dec 2026: nothing
/// disappears until the client decides). A tab whose saved list is no list of
/// objects has none here (`undefined`) and the page shows the tab's own plan,
/// as it did before layouts existed.
///
/// A list saved by the editor since 22 Dec 2026 (the record carries `asEdited`)
/// is the tab's layouts as the editor left them, an empty one included: a tab
/// whose every layout was removed has none. A list saved before that day is
/// used only while it holds something, as the page always read it.
export function readFloorPlanLayouts(value: unknown): Partial<Record<FloorPlanKey, SxsFloorPlan[]>> {
  const source = sectionRecord(value);
  const layouts = sectionRecord(source.layouts);
  const edited = source.asEdited === true;
  const read = (tab: FloorPlanKey): SxsFloorPlan[] | undefined => {
    const list = layouts[tab];
    if (!Array.isArray(list)) return undefined;
    const objects = list.filter((item) => item && typeof item === "object");
    if (edited) return objects as SxsFloorPlan[];
    return objects.length && objects.length === list.length ? (objects as SxsFloorPlan[]) : undefined;
  };
  return { one: read("one"), two: read("two"), three: read("three"), penthouse: read("penthouse") };
}

/// Whether a plan has a legend to show: at least one row in which any box says
/// something. A plan with no row, or with rows whose every box is empty, has
/// none, and the page draws no legend heading under it (the user's word of 23 Dec
/// 2026, once the client had removed their legends: with no legends added, the
/// heading does not appear either). A row is read as the page reads it: a line
/// of three boxes, or three boxes by name.
export function floorPlanHasLegend(plan: { legend?: unknown } | undefined): boolean {
  const rows = plan?.legend;
  if (!Array.isArray(rows)) return false;
  return rows.some((row) => {
    const cells: unknown[] = Array.isArray(row) ? row : row && typeof row === "object" ? [row.number, row.name, row.size] : [];
    return cells.some((cell) => typeof cell === "string" && cell.trim() !== "");
  });
}

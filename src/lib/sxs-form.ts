// ── The landing page's editor form, read ──────────────────────────────────────
// Pure readers of what the seven x seven editor posts (its save, its preview,
// a restored version), kept out of the server action so they can be tested:
// the interiors pictures, the amenities, and what has to be put right before
// the page can be saved. The rest of the form is read where it always was
// (src/app/admin/(dashboard)/seven-x-seven/actions.ts).

import { designedInteriors, floorPlansAsEdited, interiorImagesFields, MAX_AMENITIES, MIN_INTERIOR_IMAGES, type FloorPlanKey, type SxsAmenity, type SxsFloorPlan, type SxsInteriorImage } from "@/lib/sxs-content";
import { amenityIcon } from "@/lib/sxs-amenity-icons";
import { sxsDefaults } from "@/lib/sxs-defaults";

function record(item: unknown): Record<string, unknown> {
  return item && typeof item === "object" && !Array.isArray(item) ? item as Record<string, unknown> : {};
}

function text(formData: FormData, name: string, fallback = "") {
  const value = String(formData.get(name) ?? "").trim();
  return value || fallback;
}

function json<T>(formData: FormData, name: string, fallback: T): T {
  try {
    const parsed = JSON.parse(String(formData.get(name) || ""));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

const trimmed = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/// The interiors pictures in the editor's order. Since 18 Dec 2026 the editor
/// posts them as one list (`interiorImagesJson`). A version saved before that,
/// which a restore posts as it was, still has the three pictures and the list
/// the editor had: they are read here in the order the page showed them, with
/// the designed picture where one was left empty, as that page showed it.
export function interiorImagesFromForm(formData: FormData): SxsInteriorImage[] {
  // The list is there when the field holds one; a form without it, or with one that cannot be
  // read, is read the older way.
  const list = json<unknown[] | null>(formData, "interiorImagesJson", null);
  if (Array.isArray(list)) {
    return list.flatMap((item) => {
      const row = record(item);
      const src = trimmed(row.src);
      return src ? [{ src, alt: trimmed(row.alt), caption: trimmed(row.caption) }] : [];
    });
  }
  const designed = designedInteriors();
  const closing = designed[designed.length - 1];
  const listed = json<unknown[]>(formData, "apartmentGalleryJson", []).flatMap((item) => {
    const row = record(item);
    const src = trimmed(row.src);
    return src ? [{ src, alt: trimmed(row.alt), caption: "" }] : [];
  });
  return [
    { src: text(formData, "apartmentOne", designed[0]?.src ?? ""), alt: "", caption: "" },
    { src: text(formData, "apartmentTwo", designed[1]?.src ?? ""), alt: "", caption: "" },
    ...(listed.length ? listed : designed.slice(2, -1)),
    { src: text(formData, "apartmentTen", closing?.src ?? ""), alt: "", caption: "" },
  ];
}

/// The editor's pictures as they are stored in the page's content.
export function interiorImagesContent(formData: FormData) {
  return interiorImagesFields(interiorImagesFromForm(formData));
}

/// The amenities as the editor's list holds them, each with the icon it was
/// given, the one its name is designed with, or the one of its place in the
/// list: the icon the page shows, written down so the editor can change it.
export function amenitiesFromForm(formData: FormData): SxsAmenity[] {
  return json<unknown[]>(formData, "amenityJson", []).map((item, index) => {
    const row = record(item);
    const label = trimmed(row.label);
    return {
      src: trimmed(row.src),
      alt: trimmed(row.alt),
      label,
      caption: trimmed(row.caption),
      icon: amenityIcon(row.icon, label, index),
    };
  });
}

// ── The floor plans (client feedback, 22 Dec 2026) ───────────────────────────

const floorPlanTabs: readonly FloorPlanKey[] = ["one", "two", "three", "penthouse"];

/// One layout as the editor posts it: every box as it stands. Until 22 Dec 2026
/// a cleared box, and a legend with its last row removed, was refilled here
/// from the tab's designed plan, so only the penthouse (designed with no areas
/// and no legend) could be cleared. What the editor leaves empty is empty now.
export function floorPlanFromForm(value: unknown): SxsFloorPlan {
  const row = record(value);
  const text = (field: string) => (typeof row[field] === "string" ? trimmed(row[field]) : "");
  const legend = Array.isArray(row.legend) ? row.legend.flatMap((item) => {
    const entry = record(item);
    // A row is kept when it says anything.
    const cells: [string, string, string] = [trimmed(entry.number), trimmed(entry.name), trimmed(entry.size)];
    return cells.some(Boolean) ? [cells] : [];
  }) : [];
  return {
    image: text("image"), alt: text("alt"), title: text("title"), unit: text("unit"),
    totalSqft: text("totalSqft"), totalSqm: text("totalSqm"), suiteSqft: text("suiteSqft"), suiteSqm: text("suiteSqm"),
    balconySqft: text("balconySqft"), balconySqm: text("balconySqm"), legend,
  };
}

/// The layouts of each tab as the editor posts them (`plansJson`): stored as
/// they are, so what the editor cleared is cleared on the page. A tab whose
/// list is empty is a tab the page does not show. A draft from before the lists
/// (one plan per tab) is read as that tab's only layout.
export function floorPlanLayoutsFromForm(formData: FormData): Record<FloorPlanKey, SxsFloorPlan[]> {
  const source = record(json<unknown>(formData, "plansJson", {}));
  return Object.fromEntries(floorPlanTabs.map((tab) => {
    const value = source[tab];
    return [tab, Array.isArray(value) ? value.map(floorPlanFromForm) : [floorPlanFromForm(value)]];
  })) as Record<FloorPlanKey, SxsFloorPlan[]>;
}

/// The floor plans as they are stored in the page's content: the layout lists,
/// each tab's first layout under the tab's own plan (what a page without the
/// lists reads), and the mark that they are stored as edited.
export function floorPlansContent(formData: FormData) {
  const layouts = floorPlanLayoutsFromForm(formData);
  const designed = sxsDefaults.floorplans.plans as Record<FloorPlanKey, SxsFloorPlan>;
  const plans = Object.fromEntries(floorPlanTabs.map((tab) => [tab, layouts[tab][0] ?? designed[tab]])) as Record<FloorPlanKey, SxsFloorPlan>;
  return { plans, layouts, [floorPlansAsEdited]: true };
}

/// What has to be put right before the page can be saved; an empty string when
/// all is well. The lists are read the way the save reads them, so the message
/// is about what the editor sees.
export function sxsFormProblem(formData: FormData): string {
  const pictures = interiorImagesFromForm(formData).length;
  if (pictures < MIN_INTERIOR_IMAGES) {
    return `Interiors needs at least ${MIN_INTERIOR_IMAGES} pictures (${pictures} ${pictures === 1 ? "is" : "are"} there now): the first two open the section side by side and the last one closes it.`;
  }
  const amenities = json<unknown[]>(formData, "amenityJson", []);
  if (amenities.length > MAX_AMENITIES) {
    return `The amenities list has ${amenities.length} entries and can hold up to ${MAX_AMENITIES}: the panel on a laptop screen has room for six rows of three.`;
  }
  for (const [index, item] of amenities.entries()) {
    const row = record(item);
    const label = trimmed(row.label);
    if (!trimmed(row.src) || !label) {
      return `Amenity ${index + 1}${label ? ` (${label})` : ""} needs both a picture and a name: it is not shown without them.`;
    }
  }
  return "";
}

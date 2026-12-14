// ── The seven x seven landing page's built-in wording in another language ────
// The landing page shows its CMS content and, where a field is empty, wording
// built into its components (src/components/public/sxs/*). A translation in
// the CMS comes first, as everywhere. What it leaves in English — a field the
// translation does not cover, or the built-in wording itself — reads in the
// page's language here, from the dictionary (sxs and sxsFallback in
// src/lib/i18n/en.ts), when it is one of those built-in strings. A word the
// client has saved in the CMS that their sheet has no row for is in the
// dictionary too (sxsGlossary), matched the same way.
//
// The match is by English, and only on strings the page shows as words: a
// label, a title, a name, an image description. Never on an anchor, a path or a
// number, which stay as they are; nor on a measurement, except a floor plan's
// area, whose unit follows the sheet ("{number} sqft" → "{number}平方フィート").
// An English page is given everything back as it came.

import { t, type MessageKey } from "@/lib/i18n";
import en from "@/lib/i18n/en";
import { DEFAULT_LOCALE, type Locale } from "@/lib/locales";
import type { FloorPlanKey, SxsFloorPlan, SxsMilestone, SxsPlace } from "@/lib/sxs-content";

export type SxsMedia = { src: string; alt: string; label?: string; position?: string };
export type SxsNavigation = { id: string; label: string; progress: number };

/// The dictionary's built-in strings of the landing page by their English. The
/// fallbacks are read first, so that where both hold the same English the
/// fallback's key stands for it.
const builtIn: ReadonlyMap<string, MessageKey> = new Map(
  (["sxsFallback", "sxs", "sxsGlossary"] as const).flatMap((area) =>
    (Object.keys(en[area]) as (keyof (typeof en)[typeof area])[]).map((name) => {
      const key = `${area}.${name}` as MessageKey;
      return [t(DEFAULT_LOCALE, key), key] as const;
    }),
  ),
);

/// A built-in string in the page's language; anything else is given back as it is.
export function sxsWord(locale: Locale, english: string): string {
  if (locale === DEFAULT_LOCALE) return english;
  const key = builtIn.get(english);
  return key ? t(locale, key) : english;
}

const same = <T>(locale: Locale, list: readonly T[], word: (item: T) => T): T[] => (locale === DEFAULT_LOCALE ? (list as T[]) : list.map(word));

/// Image descriptions and the label under an image.
export function sxsScenes(locale: Locale, scenes: readonly SxsMedia[]): SxsMedia[] {
  return same(locale, scenes, (scene) => ({ ...scene, alt: sxsWord(locale, scene.alt), ...(scene.label !== undefined ? { label: sxsWord(locale, scene.label) } : {}) }));
}

/// The section menu's labels; its anchors are never touched.
export function sxsNavigation(locale: Locale, items: readonly SxsNavigation[]): SxsNavigation[] {
  return same(locale, items, (item) => ({ ...item, label: sxsWord(locale, item.label) }));
}

/// A list of choices, one entry to a string.
export function sxsStrings(locale: Locale, list: readonly string[]): string[] {
  return same(locale, list, (item) => sxsWord(locale, item));
}

/// Each floor plan of a tab, through sxsFloorPlan.
export function sxsFloorPlans(locale: Locale, plans: Record<FloorPlanKey, SxsFloorPlan>): Record<FloorPlanKey, SxsFloorPlan> {
  if (locale === DEFAULT_LOCALE) return plans;
  const out = {} as Record<FloorPlanKey, SxsFloorPlan>;
  for (const key of Object.keys(plans) as FloorPlanKey[]) out[key] = sxsFloorPlan(locale, plans[key]);
  return out;
}

/// One floor plan in the page's language: its description, its title, its unit,
/// the names in its legend and the unit of its areas. The tab's own plan and
/// every layout the client saved beside it (the "type a" chips) go through
/// these words. Until 12 Dec 2026 a saved layout was shown as it was saved,
/// so the whole floor-plan panel of a translated page read in English.
export function sxsFloorPlan(locale: Locale, plan: SxsFloorPlan): SxsFloorPlan {
  if (locale === DEFAULT_LOCALE) return plan;
  const title = sxsWord(locale, plan.title);
  return {
    ...plan,
    // "type a floor plan" beside the plan "type a": the client's own wording of
    // the built-in "Rendered … floor plan", so it follows the title.
    alt: plan.alt.toLowerCase() === `${plan.title} floor plan`.toLowerCase() ? t(locale, "sxsFallback.floorPlanAltOf", { name: title }) : sxsWord(locale, plan.alt),
    title,
    unit: sxsWord(locale, plan.unit),
    totalSqft: sxsArea(locale, plan.totalSqft),
    totalSqm: sxsArea(locale, plan.totalSqm),
    suiteSqft: sxsArea(locale, plan.suiteSqft),
    suiteSqm: sxsArea(locale, plan.suiteSqm),
    balconySqft: sxsArea(locale, plan.balconySqft),
    balconySqm: sxsArea(locale, plan.balconySqm),
    // The legend's names, and a word in the place of a size ("open plan"): a
    // measurement is in no dictionary, so it stays as it is.
    legend: Array.isArray(plan.legend) ? plan.legend.map(([number, name, size]) => [number, sxsWord(locale, name), sxsWord(locale, size)] as [string, string, string]) : plan.legend,
  };
}

/// An area as the page writes it ("2560 sqft", "237.83 sqm"): a number and a unit.
const AREA = /^\s*([\d.,]+)\s*(sqft|sqm)\s*$/i;

/// The number as it is and the unit in the page's language, as the client's
/// sheet words it ("sqm" → "㎡"); any other wording stays as it is.
function sxsArea(locale: Locale, text: string): string {
  const match = AREA.exec(text);
  if (!match) return text;
  return match[2].toLowerCase() === "sqft" ? t(locale, "sxsFallback.areaSqft", { number: match[1] }) : t(locale, "sxsFallback.areaSqm", { number: match[1] });
}

/// The payment milestones: their titles and the line under each. The list is
/// given back with its own element type, which is wider than SxsMilestone.
export function sxsMilestones<T extends Pick<SxsMilestone, "title" | "detail">>(locale: Locale, list: readonly T[]): T[] {
  return same(locale, list, (milestone) => ({ ...milestone, title: sxsWord(locale, milestone.title), detail: sxsWord(locale, milestone.detail) }));
}

/// A travel time as the page writes it ("9 min", "10-12 min").
const TRAVEL_TIME = /^(\d+(?:-\d+)?) min$/;

/// The travel time in the page's language, as the client's sheet words it for
/// the development pages ("{number} min" → "{number}分"); any other wording
/// stays as it is.
function travelTime(locale: Locale, minutes: string): string {
  const match = TRAVEL_TIME.exec(minutes);
  return match && locale !== DEFAULT_LOCALE ? t(locale, "dev.minutes", { number: match[1] }) : minutes;
}

/// The places on the map and in the list: their names and travel times; the
/// coordinates stay as they are.
export function sxsPlaces(locale: Locale, list: readonly SxsPlace[]): SxsPlace[] {
  return same(locale, list, (place) => ({ ...place, name: sxsWord(locale, place.name), minutes: travelTime(locale, place.minutes) }));
}

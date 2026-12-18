"use server";

import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/revalidate";
import { sxsDefaults } from "@/lib/sxs-defaults";
import { applySxsMediaMap, sxsPreviewKey, sxsSettingKey, type SxsContent } from "@/lib/sxs-content";
import { amenitiesFromForm, interiorImagesContent, sxsFormProblem } from "@/lib/sxs-form";
import { recordVersion, snapshotFormData } from "@/lib/versions";
import { revalidatePath } from "next/cache";
import { DEFAULT_LOCALE, languageNames, type Locale } from "@/lib/locales";
import { splitTranslationForm, translationDraftKey } from "@/lib/translations/form-translation";
import { writeSettingTranslation } from "@/lib/translations/store";

export type SxsFormState = { error?: string };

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

function legendRows(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const record = row as Record<string, unknown>;
    return [[String(record.number ?? ""), String(record.name ?? ""), String(record.size ?? "")]];
  });
}

function planFrom(value: unknown, fallback: Record<string, unknown>) {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    ...fallback,
    image: String(row.image || fallback.image || ""),
    alt: String(row.alt || fallback.alt || ""),
    title: String(row.title || fallback.title || ""),
    unit: String(row.unit || fallback.unit || ""),
    totalSqft: String(row.totalSqft || fallback.totalSqft || ""),
    totalSqm: String(row.totalSqm || fallback.totalSqm || ""),
    suiteSqft: String(row.suiteSqft || fallback.suiteSqft || ""),
    suiteSqm: String(row.suiteSqm || fallback.suiteSqm || ""),
    balconySqft: String(row.balconySqft || fallback.balconySqft || ""),
    balconySqm: String(row.balconySqm || fallback.balconySqm || ""),
    legend: legendRows(row.legend).length ? legendRows(row.legend) : fallback.legend,
  };
}

function sxsContentFromForm(formData: FormData): SxsContent {
  // plansJson now carries the per-tab layout lists (round three); a single
  // object from an older draft is accepted and treated as one layout per tab.
  const rawPlans = json<Record<string, unknown>>(formData, "plansJson", {} as Record<string, unknown>);
  const fallbackPlans = sxsDefaults.floorplans.plans as Record<string, Record<string, unknown>>;
  const layoutKeys = ["one", "two", "three", "penthouse"] as const;
  const layouts = layoutKeys.reduce<Record<string, Record<string, unknown>[]>>((map, key) => {
    const value = rawPlans[key];
    const list = Array.isArray(value) && value.length
      ? value.map((row) => planFrom(row, fallbackPlans[key]))
      : Array.isArray(value) && !value.length ? [] : [planFrom(value, fallbackPlans[key])];
    map[key] = list;
    return map;
  }, {});
  const plans = layoutKeys.reduce<Record<string, unknown>>((map, key) => {
    map[key] = layouts[key][0] ?? fallbackPlans[key];
    return map;
  }, {});
  const content: SxsContent = {
    ...sxsDefaults,
    seo: { title: text(formData, "seoTitle", String(sxsDefaults.seo.title)), description: text(formData, "seoDescription", String(sxsDefaults.seo.description)) },
    navigation: { items: json(formData, "navigationJson", sxsDefaults.navigation.items) },
    hero: {
      eyebrow: text(formData, "heroEyebrow"),
      headline: text(formData, "heroHeadline"),
      body: text(formData, "heroBody"),
      media: text(formData, "heroMedia"),
      gallery: json(formData, "heroGalleryJson", sxsDefaults.hero.gallery),
    },
    // A text the editor emptied shows the page's designed wording; a link emptied is the designed one.
    about: {
      headline: text(formData, "aboutHeadline"),
      body: text(formData, "aboutBody"),
      media: text(formData, "aboutMedia"),
      ctaUrl: text(formData, "aboutCtaUrl", String(sxsDefaults.about.ctaUrl)),
      factLabel: text(formData, "aboutFactLabel", String(sxsDefaults.about.factLabel)),
      factText: text(formData, "aboutFactText", String(sxsDefaults.about.factText)),
    },
    manifesto: { body: text(formData, "manifestoBody") },
    apartments: {
      headline: text(formData, "apartmentsHeadline"),
      body: text(formData, "apartmentsBody"),
      ...interiorImagesContent(formData),
      ctaLabel: text(formData, "apartmentsCtaLabel", String(sxsDefaults.apartments.ctaLabel)),
      ctaUrl: text(formData, "apartmentsCtaUrl", String(sxsDefaults.apartments.ctaUrl)),
    },
    gallery: {
      headline: text(formData, "galleryHeadline"),
      note: text(formData, "galleryNote"),
      gallery: json(formData, "exteriorGalleryJson", sxsDefaults.gallery.gallery),
    },
    exterior: {
      headline: text(formData, "exteriorHeadline"),
      body: text(formData, "exteriorBody"),
      media: text(formData, "exteriorMedia"),
      ctaLabel: text(formData, "exteriorCtaLabel", String(sxsDefaults.exterior.ctaLabel)),
      ctaUrl: text(formData, "exteriorCtaUrl", String(sxsDefaults.exterior.ctaUrl)),
      note: text(formData, "exteriorNote", String(sxsDefaults.exterior.note)),
    },
    amenities: {
      headline: text(formData, "amenitiesHeadline"),
      eyebrow: text(formData, "amenitiesEyebrow", String(sxsDefaults.amenities.eyebrow)),
      items: amenitiesFromForm(formData),
    },
    community: { headline: text(formData, "communityHeadline"), body: text(formData, "communityBody"), slides: json(formData, "communityJson", sxsDefaults.community.slides) },
    location: { headline: text(formData, "locationHeadline"), body: text(formData, "locationBody"), places: json(formData, "placesJson", sxsDefaults.location.places) },
    floorplans: {
      headline: text(formData, "floorHeadline"),
      tabOne: text(formData, "tabOne"),
      tabTwo: text(formData, "tabTwo"),
      tabThree: text(formData, "tabThree"),
      tabPenthouse: text(formData, "tabPenthouse"),
      plans,
      layouts,
    },
    payment: {
      headline: text(formData, "paymentHeadline"),
      body: text(formData, "paymentBody"),
      milestones: json(formData, "milestonesJson", sxsDefaults.payment.milestones),
    },
    register: {
      headline: text(formData, "registerHeadline"),
      body: text(formData, "registerBody"),
      consent: text(formData, "consent"),
      interestOptions: String(formData.get("interestOptions") || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    },
    footer: { body: text(formData, "footerBody"), copyright: text(formData, "footerCopyright") },
    cta: { primary: text(formData, "ctaPrimary"), secondary: text(formData, "ctaSecondary"), submit: text(formData, "ctaSubmit") },
    brand: {
      logoWhite: text(formData, "logoWhite"),
      logoBlack: text(formData, "logoBlack"),
      heroLogo: text(formData, "heroLogo"),
      markWhite: text(formData, "markWhite"),
      markBlack: text(formData, "markBlack"),
      intro: text(formData, "introImage"),
      map: text(formData, "mapImage"),
    },
    privacy: sxsDefaults.privacy,
  };
  return applySxsMediaMap(content);
}

async function writeSxs(content: SxsContent) {
  await db.siteSetting.upsert({
    where: { key: sxsSettingKey },
    create: { key: sxsSettingKey, value: content as never },
    update: { value: content as never },
  });
  revalidatePath("/seven-x-seven");
  revalidatePath("/admin/seven-x-seven");
  revalidatePublicContent();
}

export async function applySxsSettings(formData: FormData) {
  await writeSxs(sxsContentFromForm(formData));
  return { id: "sxs" };
}

export async function saveSxsPage(_prev: SxsFormState, formData: FormData): Promise<SxsFormState> {
  const { session } = await requirePermission("content.editLive");
  // The lists have their limits and their needed parts; the message says which entry (src/lib/sxs-form.ts).
  const problem = sxsFormProblem(formData);
  if (problem) return { error: problem };
  await applySxsSettings(formData);
  await recordVersion({
    entityType: "SXS_PAGE",
    entityId: "sxs",
    path: "/admin/seven-x-seven",
    label: "seven x seven",
    snapshot: snapshotFormData(formData),
    authorEmail: session.email,
  });
  await logActivity({ action: "content.save", session, entityType: "SXS_PAGE", entityId: "sxs", summary: "Saved the seven x seven residence page" });
  redirect("/admin/seven-x-seven?saved=1");
}

export async function previewSxsDraft(formData: FormData) {
  await requirePermission("content.editLive");
  // An Arabic or Japanese tab previews its translation from its own row.
  const { locale, form } = splitTranslationForm(formData);
  const content = sxsContentFromForm(form);
  const key = translationDraftKey(sxsPreviewKey, locale);
  await db.siteSetting.upsert({
    where: { key },
    create: { key, value: { content, savedAt: Date.now() } as never },
    update: { value: { content, savedAt: Date.now() } as never },
  });
  return { ok: true as const };
}

// ── Translation (the Arabic and Japanese tab) ─────────────────────────────────
//
// The text of every section, stored beside the English record in the row
// "sxs:<language>" (src/lib/translations/store.ts). Only text that differs
// from the English form can be stored; media and links are never text.

/// The landing page's translation. The same write path for the tab's save and
/// for a version restore. Without the English form, the comparison is with the
/// page as it is saved.
export async function applySxsTranslation(_id: string, locale: Locale, form: FormData, englishForm: FormData | null): Promise<{ id?: string; error?: string }> {
  const saved = (await db.siteSetting.findUnique({ where: { key: sxsSettingKey } }).catch(() => null))?.value ?? null;
  await writeSettingTranslation(sxsSettingKey, locale, englishForm ? sxsContentFromForm(englishForm) : saved, sxsContentFromForm(form));
  return { id: "sxs" };
}

export async function saveSxsTranslation(_prev: SxsFormState, formData: FormData): Promise<SxsFormState> {
  const { session } = await requirePermission("content.editLive");
  const { locale, form, english } = splitTranslationForm(formData);
  if (locale === DEFAULT_LOCALE) return { error: "Choose Arabic or Japanese to save a translation." };
  await applySxsTranslation("sxs", locale, form, english);
  const returnTo = `/admin/seven-x-seven?lang=${locale}`;
  revalidatePath("/seven-x-seven");
  revalidatePublicContent();
  await recordVersion({
    entityType: "SXS_PAGE",
    entityId: "sxs",
    path: returnTo,
    label: "seven x seven",
    snapshot: snapshotFormData(formData),
    authorEmail: session.email,
    locale,
  });
  await logActivity({ action: "content.save", session, entityType: "SXS_PAGE", entityId: "sxs", summary: `Saved the ${languageNames[locale]} translation of the seven x seven residence page` });
  redirect(`${returnTo}&saved=1`);
}



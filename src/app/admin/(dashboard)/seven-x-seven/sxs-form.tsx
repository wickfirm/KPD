"use client";

import { useActionState, useRef, useState } from "react";
import { AssetUrlField } from "@/components/admin/asset-url-field";
import { ListEditor } from "@/components/admin/list-editor";
import { AMENITY_ICONS, AMENITY_ICON_LABELS, AMENITY_ICON_NAMES, amenityIcon, type AmenityIconName } from "@/lib/sxs-amenity-icons";
import { MAX_AMENITIES, readFloorPlanLayouts, readInteriorImages, sxsHeroBuilding, type SxsContent } from "@/lib/sxs-content";
import { sxsDefaults } from "@/lib/sxs-defaults";
import { t } from "@/lib/i18n";
import { previewSxsDraft, saveSxsPage, saveSxsTranslation, type SxsFormState } from "./actions";
import { useTranslationMode } from "@/components/admin/translation-mode";
import { sxsTextFields, sxsSharedLabels } from "@/components/admin/translation-fields";
import { languageNames, type Locale } from "@/lib/locales";

type Media = { src: string; alt: string; label?: string; position?: string };
/// A picture of the interiors section, as the editor's one list holds it.
type InteriorImage = { src: string; alt: string; caption: string };
type Amenity = { src: string; alt: string; label: string; caption: string; icon: AmenityIconName };
type NavItem = { label: string; anchor: string };
type Place = { name: string; minutes: string; lat: number; lng: number; reveal: number };
type Milestone = { percent: number; title: string; detail: string; phase: "calendar" | "construction" | "handover" };
type LegendRow = { number: string; name: string; size: string };
type Plan = {
  image: string; alt: string; title: string; unit: string;
  totalSqft: string; totalSqm: string; suiteSqft: string; suiteSqm: string; balconySqft: string; balconySqm: string;
  legend: LegendRow[];
};

const initial: SxsFormState = {};
const asRecord = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const asText = (value: unknown) => typeof value === "string" ? value : "";
const asMedia = (value: unknown): Media[] => Array.isArray(value) ? value.flatMap((item) => {
  const row = asRecord(item);
  return typeof row.src === "string" ? [{ src: row.src, alt: asText(row.alt), label: asText(row.label), position: asText(row.position) }] : [];
}) : [];
const asLegend = (value: unknown): LegendRow[] => Array.isArray(value) ? value.flatMap((item) => {
  if (Array.isArray(item)) return [{ number: String(item[0] ?? ""), name: String(item[1] ?? ""), size: String(item[2] ?? "") }];
  const row = asRecord(item);
  return [{ number: asText(row.number), name: asText(row.name), size: asText(row.size) }];
}) : [];
const asAmenities = (value: unknown): Amenity[] => Array.isArray(value) ? value.flatMap((item, index) => {
  const row = asRecord(item);
  const label = asText(row.label);
  // An amenity saved without an icon shows the one its name or its place is designed with: the
  // chooser starts there.
  return [{ src: asText(row.src), alt: asText(row.alt), label, caption: asText(row.caption), icon: amenityIcon(row.icon, label, index) }];
}) : [];

/// The line the computer page shows under an interiors picture where the editor wrote none, by
/// the picture's place in the list: the third, the fourth, the sixth and the seventh have one.
function designedCaption(position: number): string {
  const key = position === 2 ? "sxs.designedForYourPace" : position === 3 ? "sxs.slowMornings" : position === 5 ? "sxs.precisionYouCanFeel" : position === 6 ? "sxs.oakAndWalnut" : null;
  return key ? t("en", key) : "";
}

/// The page's own description of the pictures the layout is built around, shown in place of an
/// empty description: the two that open the section and the one that closes it.
function designedAlt(position: number, count: number): string {
  const key = position === 0 ? "sxs.livingRoomWorkspaceAlt" : position === 1 ? "sxs.livingRoomWaterfrontAlt" : position === count - 1 ? "sxs.residentsLoungeAlt" : null;
  return key ? t("en", key) : "";
}

/// Where a button of this page may lead, offered to the link boxes as a list to pick from.
const SECTION_LINKS = "sxs-section-links";
const sectionLinks = sxsDefaults.navigation.items as Array<{ label: string; anchor: string }>;

function planOf(value: unknown): Plan {
  const row = asRecord(value);
  return {
    image: asText(row.image), alt: asText(row.alt), title: asText(row.title), unit: asText(row.unit),
    totalSqft: asText(row.totalSqft), totalSqm: asText(row.totalSqm), suiteSqft: asText(row.suiteSqft), suiteSqm: asText(row.suiteSqm),
    balconySqft: asText(row.balconySqft), balconySqm: asText(row.balconySqm), legend: asLegend(row.legend),
  };
}

/// `lang` is the language tab: "en" is the page itself; "ar" or "ja" is the
/// same editor with the page's translation in it, saved as a translation.
/// Images, floor-plan files, logos, anchors and map coordinates are shared
/// with English in every language.
export default function SxsForm({ content, lang = "en", englishId = "" }: { content: SxsContent; lang?: Locale; englishId?: string }) {
  const translating = lang !== "en";
  const [state, action, pending] = useActionState(translating ? saveSxsTranslation : saveSxsPage, initial);
  const formRef = useRef<HTMLFormElement>(null);
  useTranslationMode(formRef, { lang, englishId, textFields: sxsTextFields, sharedLabels: sxsSharedLabels });
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [navigation, setNavigation] = useState<NavItem[]>(() => Array.isArray(content.navigation.items) ? content.navigation.items as NavItem[] : []);
  const [heroGallery, setHeroGallery] = useState<Media[]>(() => asMedia(content.hero.gallery));
  const [interiorImages, setInteriorImages] = useState<InteriorImage[]>(() => readInteriorImages(content.apartments).map((image) => ({ ...image })));
  const [gallery, setGallery] = useState<Media[]>(() => asMedia(content.gallery.gallery));
  const [amenities, setAmenities] = useState<Amenity[]>(() => asAmenities(content.amenities.items));
  const [community, setCommunity] = useState<Media[]>(() => asMedia(content.community.slides));
  const [places, setPlaces] = useState<Place[]>(() => Array.isArray(content.location.places) ? content.location.places as Place[] : []);
  const [milestones, setMilestones] = useState<Milestone[]>(() => Array.isArray(content.payment.milestones) ? content.payment.milestones as Milestone[] : []);
  const floorPlans = asRecord(content.floorplans.plans);
  // The layouts as saved (src/lib/sxs-content.ts): nothing is filled in here, so the boxes hold what the
  // page shows until the editor clears them; a tab whose saved list holds nothing has the tab's own plan.
  const savedLayouts = readFloorPlanLayouts(content.floorplans);
  const layoutList = (key: "one" | "two" | "three" | "penthouse", fallbackKey: "one" | "two" | "three" | "penthouse"): Plan[] => {
    const saved = savedLayouts[key];
    if (saved) return saved.map((item) => planOf(item));
    return [planOf(floorPlans[fallbackKey])];
  };
  const [one, setOne] = useState<Plan[]>(() => layoutList("one", "one"));
  const [two, setTwo] = useState<Plan[]>(() => layoutList("two", "two"));
  const [three, setThree] = useState<Plan[]>(() => layoutList("three", "three"));
  const [penthouse, setPenthouse] = useState<Plan[]>(() => layoutList("penthouse", "penthouse"));

  async function preview() {
    if (!formRef.current) return;
    setPreviewing(true); setPreviewError("");
    const tab = window.open("about:blank", "_blank");
    try {
      await previewSxsDraft(new FormData(formRef.current));
      const target = `/admin/preview/seven-x-seven${translating ? `?lang=${lang}` : ""}`;
      if (tab) tab.location.href = target; else window.location.assign(target);
    } catch (error) {
      tab?.close();
      setPreviewError(error instanceof Error ? error.message : "Unable to build the preview.");
    } finally { setPreviewing(false); }
  }

  return <form ref={formRef} action={action}>
    {state.error ? <p className="cms-error">{state.error}</p> : null}
    {previewError ? <p className="cms-error">{previewError}</p> : null}
    <input type="hidden" name="navigationJson" value={JSON.stringify(navigation)} />
    <input type="hidden" name="heroGalleryJson" value={JSON.stringify(heroGallery)} />
    <input type="hidden" name="interiorImagesJson" value={JSON.stringify(interiorImages)} />
    <input type="hidden" name="exteriorGalleryJson" value={JSON.stringify(gallery)} />
    <input type="hidden" name="amenityJson" value={JSON.stringify(amenities)} />
    <input type="hidden" name="communityJson" value={JSON.stringify(community)} />
    <input type="hidden" name="placesJson" value={JSON.stringify(places)} />
    <input type="hidden" name="milestonesJson" value={JSON.stringify(milestones)} />
    <input type="hidden" name="plansJson" value={JSON.stringify({ one, two, three, penthouse })} />

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Search appearance</h2>
      <div className="cms-grid">
        <label className="cms-field"><span>Title</span><input name="seoTitle" defaultValue={asText(content.seo.title)} maxLength={60} /></label>
        <label className="cms-field"><span>Description</span><textarea name="seoDescription" rows={3} defaultValue={asText(content.seo.description)} maxLength={160} /></label>
      </div>
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Menu</h2>
      <ListEditor items={navigation} onChange={setNavigation} addLabel="Add menu item" newItem={() => ({ label: "", anchor: "" })} itemLabel={(item, index) => item.label || `Item ${index + 1}`}
        renderItem={(item, update) => <div className="cms-grid"><label className="cms-field"><span>Label</span><input value={item.label} onChange={(event) => update({ label: event.target.value })} /></label><label className="cms-field"><span>Section id</span><input value={item.anchor} onChange={(event) => update({ anchor: event.target.value })} /></label></div>} />
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Hero</h2>
      <div className="cms-grid">
        <label className="cms-field"><span>Kicker</span><input name="heroEyebrow" defaultValue={asText(content.hero.eyebrow)} /></label>
        <label className="cms-field"><span>Headline</span><input name="heroHeadline" defaultValue={asText(content.hero.headline)} /></label>
      </div>
      <label className="cms-field"><span>Introduction</span><textarea name="heroBody" rows={3} defaultValue={asText(content.hero.body)} /></label>
      <div className="cms-field"><span>Hero video</span><AssetUrlField name="heroMedia" defaultValue={asText(content.hero.media)} accept="video/mp4,video/webm" fileLabel="hero video" /></div>
      <ListEditor items={heroGallery} onChange={setHeroGallery} addLabel="Add hero image" newItem={() => ({ src: "", alt: "", position: "center" })} itemLabel={(item, index) => item.alt || `Image ${index + 1}`}
        renderItem={(item, update) => <><div className="cms-field"><span>Image</span><AssetUrlField value={item.src} onChange={(src) => update({ src })} accept="image/*" fileLabel="hero image" /></div><div className="cms-grid"><label className="cms-field"><span>Alt text</span><input value={item.alt} onChange={(event) => update({ alt: event.target.value })} /></label><label className="cms-field"><span>Position</span><input value={item.position} onChange={(event) => update({ position: event.target.value })} /></label></div></>} />
      <div className="cms-grid">
        <label className="cms-check"><input type="checkbox" name="heroBuilding" defaultChecked={sxsHeroBuilding(content.hero)} /><span><strong>Show the building image</strong><small>The tower the opening brings in over the hero, on a computer. Untick to hide it; the picture itself is “Intro image” under Brand images.</small></span></label>
      </div>
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">The residences</h2>
      <label className="cms-field"><span>Headline</span><input name="aboutHeadline" defaultValue={asText(content.about.headline)} /></label>
      <label className="cms-field"><span>Body</span><textarea name="aboutBody" rows={4} defaultValue={asText(content.about.body)} /></label>
      <div className="cms-field"><span>Image</span><AssetUrlField name="aboutMedia" defaultValue={asText(content.about.media)} accept="image/*" fileLabel="residences image" /></div>
      <div className="cms-grid">
        <label className="cms-field"><span>Button text</span><input name="ctaSecondary" defaultValue={asText(content.cta.secondary)} /></label>
        <label className="cms-field"><span>Button link</span><input name="aboutCtaUrl" list={SECTION_LINKS} defaultValue={asText(content.about.ctaUrl)} placeholder={String(sxsDefaults.about.ctaUrl)} /><small>A section of this page (#apartments) or a web address (https://…).</small></label>
        <label className="cms-field"><span>Unit types label</span><input name="aboutFactLabel" defaultValue={asText(content.about.factLabel)} /></label>
        <label className="cms-field"><span>Unit types</span><input name="aboutFactText" defaultValue={asText(content.about.factText)} /></label>
      </div>
      <label className="cms-field"><span>Manifesto</span><textarea name="manifestoBody" rows={3} defaultValue={asText(content.manifesto.body)} /></label>
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Interiors</h2>
      <label className="cms-field"><span>Headline</span><input name="apartmentsHeadline" defaultValue={asText(content.apartments.headline)} /></label>
      <label className="cms-field"><span>Body</span><textarea name="apartmentsBody" rows={3} defaultValue={asText(content.apartments.body)} /></label>
      <div className="cms-grid">
        <label className="cms-field"><span>Button text</span><input name="apartmentsCtaLabel" defaultValue={asText(content.apartments.ctaLabel)} /></label>
        <label className="cms-field"><span>Button link</span><input name="apartmentsCtaUrl" list={SECTION_LINKS} defaultValue={asText(content.apartments.ctaUrl)} placeholder={String(sxsDefaults.apartments.ctaUrl)} /><small>A section of this page (#floor-plans) or a web address (https://…).</small></label>
      </div>
      <p className="cms-muted">The pictures in the order they are shown. The first two open the section side by side, the last one closes it and the ones between scroll past. At least three. A caption is the line under its picture; where none is written, the 3rd, 4th, 6th and 7th carry the page’s own lines.</p>
      <ListEditor items={interiorImages} onChange={setInteriorImages} addLabel="Add interior picture" newItem={() => ({ src: "", alt: "", caption: "" })}
        itemLabel={(item, index) => (index === 0 ? "Opening picture, left" : index === 1 ? "Opening picture, right" : index === interiorImages.length - 1 ? "Closing picture" : `Picture ${index + 1}`) + (item.alt ? `: ${item.alt}` : "")}
        renderItem={(item, update, index) => <><div className="cms-field"><span>Image</span><AssetUrlField value={item.src} onChange={(src) => update({ src })} accept="image/*" fileLabel="interior picture" /></div><label className="cms-field"><span>Alt text</span><input value={item.alt} placeholder={designedAlt(index, interiorImages.length)} onChange={(event) => update({ alt: event.target.value })} /></label><label className="cms-field"><span>Caption</span><input value={item.caption} placeholder={designedCaption(index)} onChange={(event) => update({ caption: event.target.value })} /></label></>} />
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Gallery and architecture</h2>
      <div className="cms-grid">
        <label className="cms-field"><span>Gallery headline</span><input name="galleryHeadline" defaultValue={asText(content.gallery.headline)} /></label>
        <label className="cms-field"><span>Gallery note</span><input name="galleryNote" defaultValue={asText(content.gallery.note)} /></label>
      </div>
      <ListEditor items={gallery} onChange={setGallery} addLabel="Add gallery image" newItem={() => ({ src: "", alt: "" })} itemLabel={(item, index) => item.alt || `Gallery ${index + 1}`}
        renderItem={(item, update) => <><div className="cms-field"><span>Image</span><AssetUrlField value={item.src} onChange={(src) => update({ src })} accept="image/*" fileLabel="gallery image" /></div><label className="cms-field"><span>Alt text</span><input value={item.alt} onChange={(event) => update({ alt: event.target.value })} /></label></>} />
      <label className="cms-field"><span>Architecture headline</span><input name="exteriorHeadline" defaultValue={asText(content.exterior.headline)} /></label>
      <label className="cms-field"><span>Architecture body</span><textarea name="exteriorBody" rows={4} defaultValue={asText(content.exterior.body)} /></label>
      <div className="cms-field"><span>Architecture image</span><AssetUrlField name="exteriorMedia" defaultValue={asText(content.exterior.media)} accept="image/*" fileLabel="architecture image" /></div>
      <div className="cms-grid">
        <label className="cms-field"><span>Button text</span><input name="exteriorCtaLabel" defaultValue={asText(content.exterior.ctaLabel)} /></label>
        <label className="cms-field"><span>Button link</span><input name="exteriorCtaUrl" list={SECTION_LINKS} defaultValue={asText(content.exterior.ctaUrl)} placeholder={String(sxsDefaults.exterior.ctaUrl)} /><small>A section of this page (#about-sevenxseven) or a web address (https://…).</small></label>
      </div>
      <label className="cms-field"><span>Line under the button</span><input name="exteriorNote" defaultValue={asText(content.exterior.note)} /></label>
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Amenities</h2>
      <label className="cms-field"><span>Small heading</span><input name="amenitiesEyebrow" defaultValue={asText(content.amenities.eyebrow)} /></label>
      <label className="cms-field"><span>Headline</span><input name="amenitiesHeadline" defaultValue={asText(content.amenities.headline)} /></label>
      <p className="cms-muted">The list is the grid, in this order, and the pictures change with it. Up to {MAX_AMENITIES}. After you move an amenity, check its name on the Arabic and Japanese tabs: a translation stays with the place in the list, not with the picture.</p>
      <ListEditor items={amenities} onChange={setAmenities} addLabel="Add amenity" newItem={(): Amenity => ({ src: "", alt: "", label: "", caption: "", icon: "leaf" })} max={MAX_AMENITIES} itemLabel={(item, index) => item.label || `Amenity ${index + 1}`}
        renderItem={(item, update) => <><label className="cms-field"><span>Name</span><input value={item.label} onChange={(event) => update({ label: event.target.value })} /></label><label className="cms-field"><span>Caption</span><input value={item.caption} placeholder={item.label} onChange={(event) => update({ caption: event.target.value })} /><small>The line under the picture. Leave empty to show the name.</small></label><div className="cms-grid"><label className="cms-field"><span>Icon</span><IconChoice icon={item.icon} onChange={(icon) => update({ icon })} /></label><div className="cms-field"><span>Image</span><AssetUrlField value={item.src} onChange={(src) => update({ src })} accept="image/*" fileLabel="amenity picture" /></div></div><label className="cms-field"><span>Alt text</span><input value={item.alt} onChange={(event) => update({ alt: event.target.value })} /></label></>} />
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Community and location</h2>
      <label className="cms-field"><span>Community headline</span><input name="communityHeadline" defaultValue={asText(content.community.headline)} /></label>
      <label className="cms-field"><span>Community body</span><textarea name="communityBody" rows={4} defaultValue={asText(content.community.body)} /></label>
      <ListEditor items={community} onChange={setCommunity} addLabel="Add community image" newItem={() => ({ src: "", alt: "" })} itemLabel={(item, index) => item.alt || `Slide ${index + 1}`}
        renderItem={(item, update) => <><div className="cms-field"><span>Image</span><AssetUrlField value={item.src} onChange={(src) => update({ src })} accept="image/*" fileLabel="community image" /></div><label className="cms-field"><span>Alt text</span><input value={item.alt} onChange={(event) => update({ alt: event.target.value })} /></label></>} />
      <div className="cms-grid">
        <label className="cms-field"><span>Community button text</span><input name="communityCtaLabel" defaultValue={asText(content.community.ctaLabel)} placeholder={asText(content.cta.primary) || String(sxsDefaults.cta.primary)} /><small>The button under the community text. Empty keeps the main button’s text.</small></label>
        <label className="cms-field"><span>Community button link</span><input name="communityCtaUrl" list={SECTION_LINKS} defaultValue={asText(content.community.ctaUrl)} /><small>Empty: the button opens the registration form. Or a section of this page (#contact) or a web address (https://…).</small></label>
      </div>
      <label className="cms-field"><span>Location headline</span><input name="locationHeadline" defaultValue={asText(content.location.headline)} /></label>
      <label className="cms-field"><span>Location body</span><textarea name="locationBody" rows={4} defaultValue={asText(content.location.body)} /></label>
      <ListEditor items={places} onChange={setPlaces} addLabel="Add place" newItem={() => ({ name: "", minutes: "", lat: 25.18, lng: 55.32, reveal: 0.5 })} itemLabel={(item, index) => item.name || `Place ${index + 1}`}
        renderItem={(item, update) => <div className="cms-grid"><label className="cms-field"><span>Name</span><input value={item.name} onChange={(event) => update({ name: event.target.value })} /></label><label className="cms-field"><span>Time</span><input value={item.minutes} onChange={(event) => update({ minutes: event.target.value })} /></label><label className="cms-field"><span>Latitude</span><input value={item.lat} onChange={(event) => update({ lat: Number(event.target.value) })} /></label><label className="cms-field"><span>Longitude</span><input value={item.lng} onChange={(event) => update({ lng: Number(event.target.value) })} /></label></div>} />
      <div className="cms-field"><span>Mobile map</span><AssetUrlField name="mapImage" defaultValue={asText(content.brand.map)} accept="image/*" fileLabel="location map" specs="Mobile portrait, about 900 × 1400px, under 4 MB." /></div>
      <div className="cms-field"><span>Desktop map</span><AssetUrlField name="desktopMap" defaultValue={asText(content.brand.desktopMap)} accept="image/*" fileLabel="desktop map" specs="Wide, 16:9, at least 2000px wide, under 4 MB. The map of the “close to what matters” section on a computer, beside the text, with the residence marker at the centre of the picture. Empty shows the designed map." /></div>
    </section>

    <FloorPlanLayoutsEditor title="One bedroom" layouts={one} onChange={setOne} tabName="tabOne" tabDefault={asText(content.floorplans.tabOne)} />
    <FloorPlanLayoutsEditor title="Two bedrooms" layouts={two} onChange={setTwo} tabName="tabTwo" tabDefault={asText(content.floorplans.tabTwo)} />
    <FloorPlanLayoutsEditor title="Three bedrooms" layouts={three} onChange={setThree} tabName="tabThree" tabDefault={asText(content.floorplans.tabThree)} />
    <FloorPlanLayoutsEditor title="Penthouse" layouts={penthouse} onChange={setPenthouse} tabName="tabPenthouse" tabDefault={asText(content.floorplans.tabPenthouse)} />
    <label className="cms-field"><span>Floor plans label</span><input name="floorHeadline" defaultValue={asText(content.floorplans.headline)} /></label>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Payment plan</h2>
      <label className="cms-field"><span>Headline</span><input name="paymentHeadline" defaultValue={asText(content.payment.headline)} /></label>
      <label className="cms-field"><span>Body</span><textarea name="paymentBody" rows={3} defaultValue={asText(content.payment.body)} /></label>
      <div className="cms-grid">
        <label className="cms-field"><span>Button text</span><input name="paymentCtaLabel" defaultValue={asText(content.payment.ctaLabel)} placeholder={asText(content.cta.primary) || String(sxsDefaults.cta.primary)} /><small>The button under the text. Empty keeps the main button’s text.</small></label>
        <label className="cms-field"><span>Button link</span><input name="paymentCtaUrl" list={SECTION_LINKS} defaultValue={asText(content.payment.ctaUrl)} /><small>Empty: the button opens the registration form. Or a section of this page (#contact) or a web address (https://…).</small></label>
      </div>
      <ListEditor items={milestones} onChange={setMilestones} addLabel="Add milestone" newItem={(): Milestone => ({ percent: 5, title: "", detail: "", phase: "calendar" })} itemLabel={(item, index) => item.title || `Milestone ${index + 1}`}
        renderItem={(item, update) => <MilestoneFields item={item} update={update} />} />
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Enquiry and buttons</h2>
      <div className="cms-grid">
        <label className="cms-field"><span>Form headline</span><input name="registerHeadline" defaultValue={asText(content.register.headline)} /></label>
        <label className="cms-field"><span>Primary button</span><input name="ctaPrimary" defaultValue={asText(content.cta.primary)} /><small>The main button’s text: the buttons in Community and in Payment plan read it where their own Button text box is empty.</small></label>
        <label className="cms-field"><span>Submit button</span><input name="ctaSubmit" defaultValue={asText(content.cta.submit)} /></label>
      </div>
      <label className="cms-field"><span>Form introduction</span><textarea name="registerBody" rows={3} defaultValue={asText(content.register.body)} /></label>
      <label className="cms-field"><span>Interest choices</span><textarea name="interestOptions" rows={4} defaultValue={(content.register.interestOptions as string[] | undefined)?.join("\n") ?? ""} /><small>One choice on each line.</small></label>
      <label className="cms-field"><span>Consent</span><textarea name="consent" rows={3} defaultValue={asText(content.register.consent)} /></label>
      <div className="cms-field"><span>Contact background picture</span><AssetUrlField name="contactBackground" defaultValue={asText(content.footer.background)} accept="image/*" fileLabel="contact background" specs="Wide, about 1920 × 1280px, under 4 MB. Shown behind the form at the end of the page, on a computer and on a phone." /></div>
      <label className="cms-field"><span>Contact background description</span><input name="contactBackgroundAlt" defaultValue={asText(content.footer.alt)} placeholder={t("en", "sxs.illuminatedAtDuskAlt")} /><small>Read to visitors who cannot see the picture. Empty keeps the designed one.</small></label>
      <label className="cms-field"><span>Footer statement</span><textarea name="footerBody" rows={3} defaultValue={asText(content.footer.body)} /></label>
      <label className="cms-field"><span>Copyright</span><input name="footerCopyright" defaultValue={asText(content.footer.copyright)} /></label>
    </section>

    <section className="cms-editor-section">
      <h2 className="cms-form-heading">Brand images</h2>
      <div className="cms-field"><span>Hero logo</span><AssetUrlField name="heroLogo" fileUse="logo" defaultValue={asText(content.brand.heroLogo)} accept="image/*" fileLabel="hero logo" specs="The large logo over the first screen, and the small one in a phone's header: a white logo on a transparent background, about 1000 x 500px, under 2 MB. Leave empty to show the white logo." /></div>
      <div className="cms-grid">
        <div className="cms-field"><span>White logo</span><AssetUrlField name="logoWhite" fileUse="logo" defaultValue={asText(content.brand.logoWhite)} accept="image/*" fileLabel="white logo" specs="For dark backgrounds: the menu, a phone's header and the footer, and the hero while no hero logo is set. A white logo on a transparent background, about 360 x 180px, under 1 MB." /></div>
        <div className="cms-field"><span>Black logo</span><AssetUrlField name="logoBlack" fileUse="logo" defaultValue={asText(content.brand.logoBlack)} accept="image/*" fileLabel="black logo" specs="For light backgrounds: the logo that travels down the page over the light sections. A black logo on a transparent background, about 360 x 180px, under 1 MB." /></div>
        <div className="cms-field"><span>White mark</span><AssetUrlField name="markWhite" fileUse="logo" defaultValue={asText(content.brand.markWhite)} accept="image/*" fileLabel="white mark" specs="Transparent PNG, about 200 × 200px, under 500 KB." /></div>
        <div className="cms-field"><span>Black mark</span><AssetUrlField name="markBlack" fileUse="logo" defaultValue={asText(content.brand.markBlack)} accept="image/*" fileLabel="black mark" specs="Transparent PNG, about 200 × 200px, under 500 KB." /></div>
        <div className="cms-field"><span>Intro image</span><AssetUrlField name="introImage" defaultValue={asText(content.brand.intro)} accept="image/*" fileLabel="intro image" /></div>
      </div>
      {/* The sections a button's link can point at, offered by the link boxes. */}
      <datalist id={SECTION_LINKS}>{sectionLinks.map((section) => <option value={`#${section.anchor}`} key={section.anchor}>{section.label}</option>)}</datalist>
    </section>

    <div className="cms-actions">
      <button className="cms-btn" type="submit" disabled={pending}>{pending ? "Saving…" : translating ? `Save ${languageNames[lang]} translation` : "Save page"}</button>
      <button className="cms-btn cms-btn--ghost" type="button" onClick={preview} disabled={previewing}>{previewing ? "Opening…" : "Preview"}</button>
    </div>
  </form>;
}

/// The icon of an amenity, shown beside the menu that chooses it.
function IconChoice({ icon, onChange }: { icon: AmenityIconName; onChange: (icon: AmenityIconName) => void }) {
  const Icon = AMENITY_ICONS[icon];
  return <span className="cms-icon-choice"><Icon aria-hidden="true" /><select value={icon} onChange={(event) => onChange(event.target.value as AmenityIconName)}>{AMENITY_ICON_NAMES.map((name) => <option value={name} key={name}>{AMENITY_ICON_LABELS[name]}</option>)}</select></span>;
}

function MilestoneFields({ item, update }: { item: Milestone; update: (changes: Partial<Milestone>) => void }) {
  return <div className="cms-grid">
    <label className="cms-field"><span>Percent</span><input value={String(item.percent)} onChange={(event) => update({ percent: Number(event.target.value) })} /></label>
    <label className="cms-field"><span>Title</span><input value={item.title} onChange={(event) => update({ title: event.target.value })} /></label>
    <label className="cms-field"><span>Detail</span><input value={item.detail} onChange={(event) => update({ detail: event.target.value })} /></label>
    <label className="cms-field"><span>Phase</span><select value={item.phase} onChange={(event) => { const phase = event.target.value; update({ phase: phase === "construction" || phase === "handover" ? phase : "calendar" }); }}><option value="calendar">Reservation calendar</option><option value="construction">Building progress</option><option value="handover">Handover</option></select></label>
  </div>;
}

function FloorPlanLayoutsEditor({ title, layouts, onChange, tabName, tabDefault }: { title: string; layouts: Plan[]; onChange: (layouts: Plan[]) => void; tabName: string; tabDefault: string }) {
  return <section className="cms-editor-section">
    <h2 className="cms-form-heading">{title}</h2>
    <div className="cms-grid">
      <label className="cms-field"><span>Tab label</span><input name={tabName} defaultValue={tabDefault} /></label>
    </div>
    <p className="cms-muted">Each layout becomes a chip on the public page under the tab. The first one shows by default. The page shows what these boxes hold, so to take something off the page clear its boxes and save: an area left empty shows no figure (as the penthouse’s do), and a legend row left empty is left out, and with no row left the legend heading is not shown either. Remove every layout and the tab itself is not shown.</p>
    <ListEditor items={layouts} onChange={onChange} addLabel="Add layout" newItem={() => ({ image: "", alt: "", title: "", unit: "", totalSqft: "", totalSqm: "", suiteSqft: "", suiteSqm: "", balconySqft: "", balconySqm: "", legend: [] })} itemLabel={(item, index) => item.title || `Layout ${index + 1}`}
      renderItem={(plan, update) => <>
        <div className="cms-grid">
          <label className="cms-field"><span>Chip label / heading</span><input value={plan.title} onChange={(event) => update({ title: event.target.value })} /></label>
          <label className="cms-field"><span>Unit</span><input value={plan.unit} onChange={(event) => update({ unit: event.target.value })} /></label>
          <label className="cms-field"><span>Alt text</span><input value={plan.alt} onChange={(event) => update({ alt: event.target.value })} /></label>
        </div>
        <div className="cms-field"><span>Plan image</span><AssetUrlField value={plan.image} onChange={(image) => update({ image })} accept="image/*" fileLabel="plan" specs="Wide, about 1600 x 1200px, under 4 MB." /></div>
        <div className="cms-grid">
          <label className="cms-field"><span>Total sq ft</span><input value={plan.totalSqft} onChange={(event) => update({ totalSqft: event.target.value })} /></label>
          <label className="cms-field"><span>Total sq m</span><input value={plan.totalSqm} onChange={(event) => update({ totalSqm: event.target.value })} /></label>
          <label className="cms-field"><span>Suite sq ft</span><input value={plan.suiteSqft} onChange={(event) => update({ suiteSqft: event.target.value })} /></label>
          <label className="cms-field"><span>Suite sq m</span><input value={plan.suiteSqm} onChange={(event) => update({ suiteSqm: event.target.value })} /></label>
          <label className="cms-field"><span>Balcony sq ft</span><input value={plan.balconySqft} onChange={(event) => update({ balconySqft: event.target.value })} /></label>
          <label className="cms-field"><span>Balcony sq m</span><input value={plan.balconySqm} onChange={(event) => update({ balconySqm: event.target.value })} /></label>
        </div>
        <ListEditor items={plan.legend} onChange={(legend) => update({ legend })} addLabel="Add legend row" newItem={() => ({ number: "", name: "", size: "" })} itemLabel={(item, index) => item.name || `Row ${index + 1}`}
          renderItem={(item, change) => <div className="cms-grid"><label className="cms-field"><span>Number</span><input value={item.number} onChange={(event) => change({ number: event.target.value })} /></label><label className="cms-field"><span>Room</span><input value={item.name} onChange={(event) => change({ name: event.target.value })} /></label><label className="cms-field"><span>Size</span><input value={item.size} onChange={(event) => change({ size: event.target.value })} /></label></div>} />
      </>} />
  </section>;
}
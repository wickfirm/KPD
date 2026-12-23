"use client";

/// <reference types="google.maps" />

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import {
  Building2,
  CalendarDays,
  KeyRound,
  Menu,
  X
} from "lucide-react";
import { AMENITY_ICONS, amenityIcon } from "@/lib/sxs-amenity-icons";
import {
  applySxsMediaMap,
  floorPlanHasLegend,
  liveSnapPoints,
  readAmenities,
  readFloorPlanLayout,
  readFloorPlanLayouts,
  readFloorPlans,
  readInteriorImages,
  readMilestones,
  readPlaces,
  sxsDesignedProgress,
  sxsHeroBuilding,
  sxsLiveProgress,
  sxsStageLength,
  type SxsAmenity,
  type SxsContent,
  type SxsSectionKey,
} from "@/lib/sxs-content";
import { sxsDefaults } from "@/lib/sxs-defaults";
import { ctaTarget, type CtaTarget } from "@/lib/cta-link";
import { DEFAULT_LOCALE, localeHref, type Locale } from "@/lib/locales";
import { formMessage, t } from "@/lib/i18n";
import { sxsFloorPlan, sxsFloorPlans, sxsMilestones, sxsNavigation, sxsPlaces, sxsScenes, sxsStrings, sxsWord } from "@/lib/sxs-language";
import { trackFormSuccess } from "@/lib/tracking";
import { MobilePublicSite } from "./MobilePublicSite";
import { InterestCta, SectionCta } from "./SectionCta";
import { LanguageSwitcher } from "../language-switcher";

type SectionKey = SxsSectionKey;
export type PublishedContent = SxsContent;

/// The inquiry type the landing page's two forms post under, and announce to
/// Tag Manager (src/lib/tracking.ts).
const leadInquiryType = "seven x seven residence";

const heroGallery = [
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(1).png", alt: "seven x seven residents lounge", position: "62% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(2).png", alt: "seven x seven residential lobby", position: "64% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(7).png", alt: "seven x seven fitness suite", position: "68% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(8).png", alt: "seven x seven yoga studio", position: "66% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(11).png", alt: "seven x seven pool terrace", position: "64% 50%" },
  { src: "/assets/hero/Hero%20Gallery/20260914_SevenXSeven_Amenities_ColourDraft1.pdf%20(13).png", alt: "seven x seven outdoor wellness terrace", position: "68% 50%" }
];

const manifestoText = "Explore one home for every kind of day. Surrounded by light. Shaped by details.";

const galleryImages = [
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
const designedAmenities = applySxsMediaMap(sxsDefaults.amenities.items as SxsAmenity[]);

const communitySlides = [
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

const distanceHeading = "close to what matters.";
const distanceDescription =
  "Meydan Horizon, within the wider MBR City, connects seven x seven residences to schools, business hubs, cultural districts, dining addresses and shopping centres. Everything stays within easy reach.";

const defaultDistancePlaces = [
  { name: "Ras Al Khor Wildlife Sanctuary", minutes: "9 min", lat: 25.1926, lng: 55.3601, reveal: 0.08 },
  { name: "Downtown Dubai / Burj Khalifa / Dubai Mall", minutes: "10-12 min", lat: 25.1972, lng: 55.2744, reveal: 0.15 },
  { name: "Dubai Creek Harbour", minutes: "10-12 min", lat: 25.202, lng: 55.344, reveal: 0.22 },
  { name: "Dubai Design District", minutes: "12 min", lat: 25.1865, lng: 55.2993, reveal: 0.3 },
  { name: "DIFC / Business Bay / DWTC", minutes: "12-15 min", lat: 25.2118, lng: 55.2796, reveal: 0.38 },
  { name: "Meydan One Mall", minutes: "17 min", lat: 25.1633, lng: 55.3037, reveal: 0.46 },
  { name: "Meydan Racecourse", minutes: "19 min", lat: 25.1572, lng: 55.3004, reveal: 0.54 },
  { name: "City Walk", minutes: "20 min", lat: 25.2074, lng: 55.2623, reveal: 0.62 },
  { name: "Dubai Marina", minutes: "22 min", lat: 25.0805, lng: 55.1403, reveal: 0.7 },
  { name: "Mall of the Emirates", minutes: "25 min", lat: 25.1181, lng: 55.2006, reveal: 0.78 },
  { name: "Palm Jumeirah", minutes: "28 min", lat: 25.1124, lng: 55.139, reveal: 0.92 }
];

const residenceCoordinates = { lat: 25.18141, lng: 55.32252 };

const renderedFloorPlanImage = "/assets/plans/rendered-floorplan.png";

const defaultFloorPlans = {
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

type FloorPlanKey = keyof typeof defaultFloorPlans;
const floorPlanTabLabels: Record<FloorPlanKey, string> = {
  one: "1 bedroom",
  two: "2 bedrooms",
  three: "3 bedrooms",
  penthouse: "penthouse"
};

const defaultPaymentMilestones = [
  { percent: 20, title: "day 1", detail: "At the time of booking", phase: "calendar" },
  { percent: 10, title: "60 days", detail: "After the reservation date", phase: "calendar" },
  { percent: 10, title: "120 days", detail: "After the reservation date", phase: "calendar" },
  { percent: 5, title: "240 days", detail: "After the reservation date", phase: "calendar" },
  { percent: 5, title: "360 days", detail: "After the reservation date", phase: "calendar" },
  { percent: 5, title: "30% built", detail: "On 30% construction completion", phase: "construction" },
  { percent: 5, title: "40% built", detail: "On 40% construction completion", phase: "construction" },
  { percent: 5, title: "50% built", detail: "On 50% construction completion", phase: "construction" },
  { percent: 5, title: "60% built", detail: "On 60% construction completion", phase: "construction" },
  { percent: 30, title: "handover", detail: "On completion of the project", phase: "handover" }
] as const;

const sectionNavigation = [
  { id: "home", label: "home", progress: 0 },
  { id: "about-sevenxseven", label: "the residences", progress: 2 },
  { id: "apartments", label: "interiors", progress: 4 },
  { id: "gallery", label: "gallery", progress: 8.8 },
  { id: "exterior", label: "architecture", progress: 15.3 },
  { id: "amenities", label: "amenities", progress: 16.3 },
  { id: "community", label: "community", progress: 22.3 },
  { id: "location", label: "location", progress: 23.3 },
  { id: "floor-plans", label: "floor plans", progress: 24.3 },
  { id: "payment-plan", label: "payment plan", progress: 25.3 },
  { id: "contact", label: "contact", progress: 31.3 }
] as const;

const rollbackFreeRanges = [
  [3, 7.8],
  [8.8, 14.3],
  [25.3, 30.3]
] as const;

const distanceAreaLabels = [
  { name: "Deira", lat: 25.2697, lng: 55.3095 },
  { name: "Jumeirah", lat: 25.215, lng: 55.246 },
  { name: "Business Bay", lat: 25.185, lng: 55.264 },
  { name: "Meydan", lat: 25.167, lng: 55.31 },
  { name: "Al Barsha", lat: 25.1124, lng: 55.2007 },
  { name: "Dubai Marina", lat: 25.0805, lng: 55.1403 }
];

export function SevenXSevenFresh({ content, english, hidden, preview = false, locale, switcherLocales }: { content: PublishedContent; english?: PublishedContent; hidden?: readonly string[]; preview?: boolean; locale: Locale; switcherLocales: Locale[] }) {
  const text = (section: SectionKey, key: string, fallback: string) => {
    const value = content[section]?.[key];
    // What the translation left in English, where it is one of the page's built-in
    // strings, reads in the page's language (src/lib/sxs-language.ts).
    return sxsWord(locale, typeof value === "string" && value.trim() ? value : fallback);
  };
  const items = (section: SectionKey, key: string, fallback: string[]) => {
    const value = content[section]?.[key];
    return Array.isArray(value) && value.every((item) => typeof item === "string") && value.length ? value : fallback;
  };
  const media = (section: SectionKey, key: string, fallback: string) => {
    const value = content[section]?.[key];
    return typeof value === "string" && (/^https?:\/\//i.test(value) || value.startsWith("/")) ? value : fallback;
  };
  const mediaItems = (section: SectionKey, key: string, fallback: Array<{ src: string; alt: string; label?: string; position?: string }>) => {
    const value = content[section]?.[key];
    if (!Array.isArray(value) || !value.length) return fallback;
    return value.map((item, index) => {
      if (typeof item === "string") return { ...fallback[index % fallback.length], src: item };
      const record = item && typeof item === "object" ? item as Record<string, unknown> : {};
      return { src: typeof record.media === "string" ? record.media : typeof record.src === "string" ? record.src : fallback[index % fallback.length].src, alt: typeof record.alt === "string" ? record.alt : fallback[index % fallback.length].alt, label: typeof record.label === "string" ? record.label : fallback[index % fallback.length].label, position: typeof record.position === "string" ? record.position : fallback[index % fallback.length].position };
    });
  };
  const heroScenes = sxsScenes(locale, mediaItems("hero", "gallery", heroGallery));
  // The interiors pictures in the editor's order (18 Dec 2026): the first two open the section side by
  // side, the last one closes it and the ones between scroll past. Until the editor saves the list,
  // it is the three pictures and the list there were before (src/lib/sxs-content.ts). The first two
  // and the last are described by the page's own words where the editor left theirs empty.
  const interiorSource = readInteriorImages(content.apartments);
  const interiorImages = interiorSource.map((image, index) => ({
    ...image,
    alt: sxsWord(locale, image.alt) || (index === 0 ? t(locale, "sxs.livingRoomWorkspaceAlt") : index === 1 ? t(locale, "sxs.livingRoomWaterfrontAlt") : index === interiorSource.length - 1 ? t(locale, "sxs.residentsLoungeAlt") : ""),
    caption: sxsWord(locale, image.caption),
  }));
  const exteriorGalleryScenes = sxsScenes(locale, mediaItems("gallery", "gallery", galleryImages));
  // One amenity is one entry of the list in the CMS, in its order and with its own icon: this list
  // is the grid under the heading, and the pictures wipe through it in the same order. An amenity
  // saved without an icon keeps the one its designed name has; on another language's page the
  // name reads in that language, so the name is also read from the English content.
  const amenityItems = readAmenities(content.amenities?.items, designedAmenities);
  const amenityNames = readAmenities(english?.amenities?.items, amenityItems).map((item) => item.label);
  const amenitySceneData = amenityItems.map((item, index) => ({
    src: item.src,
    alt: sxsWord(locale, item.alt),
    label: sxsWord(locale, item.label),
    caption: sxsWord(locale, item.caption),
    icon: amenityIcon(item.icon, amenityNames[index] ?? item.label, index),
  }));
  const communitySceneData = sxsScenes(locale, mediaItems("community", "slides", communitySlides));
  const liveFloorPlans = sxsFloorPlans(locale, readFloorPlans(content.floorplans?.plans, defaultFloorPlans));
  // Layouts per tab (client round three): an explicit list of plans switches the tab through type
  // chips; a tab saved before the lists keeps its single plan. The lists are read as they are stored
  // (22 Dec 2026): the areas and the legend a layout holds are the client's to clear in the editor,
  // so the page keeps showing them until then, and a tab whose every layout was removed is not on the
  // page. On another language's page a saved layout is worded like the plan it stands beside; an
  // English page has it as it was saved.
  const savedLayouts = readFloorPlanLayouts(content.floorplans);
  const floorPlanLayouts = (Object.keys(floorPlanTabLabels) as FloorPlanKey[]).reduce((map, key) => {
    const saved = savedLayouts[key];
    map[key] = (saved
      ? (locale === DEFAULT_LOCALE ? saved : saved.map((item) => sxsFloorPlan(locale, readFloorPlanLayout(item))))
      : [liveFloorPlans[key]]) as (typeof liveFloorPlans)[FloorPlanKey][];
    return map;
  }, {} as Record<FloorPlanKey, (typeof liveFloorPlans)[FloorPlanKey][]>);
  const floorPlanTabsList = (Object.keys(floorPlanTabLabels) as FloorPlanKey[]).filter((key) => floorPlanLayouts[key].length > 0);
  // The sections the editor switched off under "Sections on this page" (22 Dec 2026), by the id of
  // their element; the floor plans are among them when no tab has a layout left. The opening screen
  // is never one of them: the page starts there.
  const hiddenSections = useMemo(() => {
    const list = (hidden ?? []).filter((id) => id !== "home");
    return floorPlanTabsList.length || list.includes("floor-plans") ? list : [...list, "floor-plans"];
  }, [hidden, floorPlanTabsList.length]);
  const shown = (id: string) => !hiddenSections.includes(id);
  const manifestoCopy = text("manifesto", "body", manifestoText);
  const distanceHeadingCopy = text("location", "headline", distanceHeading);
  const distanceDescriptionCopy = text("location", "body", distanceDescription);
  const navigationValue = content.navigation?.items;
  const listedSections = sxsNavigation(locale, Array.isArray(navigationValue) && navigationValue.length
    ? navigationValue.map((item, index) => {
        if (typeof item === "string") return { ...sectionNavigation[index % sectionNavigation.length], label: item };
        const record = item && typeof item === "object" ? item as Record<string, unknown> : {};
        const anchor = typeof record.anchor === "string" ? record.anchor.replace(/^#/, "") : sectionNavigation[index % sectionNavigation.length].id;
        const known = sectionNavigation.find((entry) => entry.id === anchor);
        return { id: anchor, label: typeof record.label === "string" ? record.label : anchor.replaceAll("-", " "), progress: known?.progress ?? (index / Math.max(navigationValue.length - 1, 1)) * 31.3 };
      })
    : [...sectionNavigation]);
  // A section switched off is not in the menu.
  const navigationSections = listedSections.filter((section) => shown(section.id));
  // The sections a button may lead to (18 Dec 2026): the page's own, and any the menu lists.
  const sectionIds = [...new Set<string>([...sectionNavigation.map((section) => section.id), ...listedSections.map((section) => section.id)])];
  const designed = (section: SectionKey, key: string) => String(sxsDefaults[section][key] ?? "");
  const designedSection = (section: SectionKey) => designed(section, "ctaUrl").replace(/^#/, "");
  // The three buttons whose wording and link are edited in the CMS. A link that is a section
  // of this page keeps the button it always was; an address makes it a link in the same clothes
  // (src/lib/cta-link.ts). A button that leads to a section switched off has nowhere to go, so it
  // is not shown until that section is back or its link is changed (22 Dec 2026).
  const sectionCta = (saved: unknown, section: SectionKey) => {
    const target = ctaTarget(saved, designedSection(section), sectionIds);
    return target.kind === "section" && !shown(target.id) ? null : target;
  };
  const aboutCta = sectionCta(content.about?.ctaUrl, "about");
  const apartmentsCta = sectionCta(content.apartments?.ctaUrl, "apartments");
  const exteriorCta = sectionCta(content.exterior?.ctaUrl, "exterior");
  const apartmentsCtaLabel = text("apartments", "ctaLabel", designed("apartments", "ctaLabel"));
  const exteriorCtaLabel = text("exterior", "ctaLabel", designed("exterior", "ctaLabel"));
  const factLabel = text("about", "factLabel", designed("about", "factLabel"));
  const factText = text("about", "factText", designed("about", "factText"));
  const exteriorNote = text("exterior", "note", designed("exterior", "note"));
  const amenitiesEyebrow = text("amenities", "eyebrow", designed("amenities", "eyebrow"));
  const interestOptions = sxsStrings(locale, items("register", "interestOptions", ["Information about the project", "A property consultant to contact me", "Book a private viewing"]));
  // The same choices in English (english is the page's English content on another
  // language's page): a choice reads in the visitor's language and posts the
  // English entry at the same position of the list. Never the translated label.
  const englishChoices = english?.register?.interestOptions;
  const englishInterestOptions = Array.isArray(englishChoices) && englishChoices.every((item) => typeof item === "string") && englishChoices.length ? englishChoices : interestOptions;
  const primaryCta = text("cta", "primary", "register your interest");
  const secondaryCta = text("cta", "secondary", "explore residences");
  const submitCta = text("cta", "submit", primaryCta);
  // The two "Register your interest" buttons (23 Dec 2026): Community and Payment plan each have
  // their own text, and read the page's main button's where theirs is empty. With its link box
  // blank a button opens the registration form, as it always did; a section of this page makes it
  // scroll there and an address makes it a link. A link to a section that is switched off has
  // nowhere to go, so it keeps the form.
  const communityCtaLabel = text("community", "ctaLabel", primaryCta);
  const paymentCtaLabel = text("payment", "ctaLabel", primaryCta);
  const interestCta = (saved: unknown): CtaTarget | null => {
    const target = ctaTarget(saved, "", sectionIds);
    return target.kind === "section" ? (target.id && shown(target.id) ? target : null) : target;
  };
  const communityCtaTarget = interestCta(content.community?.ctaUrl);
  const paymentCtaTarget = interestCta(content.payment?.ctaUrl);
  const consentCopy = text("register", "consent", "By submitting this form you agree to share your details so the sales team can contact you and accept our privacy policy.").replace(/privacy policy\.?$/i, "").trim();
  const livePaymentMilestones = sxsMilestones(locale, readMilestones(content.payment?.milestones, defaultPaymentMilestones));
  const liveDistancePlaces = sxsPlaces(locale, readPlaces(content.location?.places, defaultDistancePlaces));
  const floorPlanTabs: Record<FloorPlanKey, string> = {
    one: text("floorplans", "tabOne", floorPlanTabLabels.one),
    two: text("floorplans", "tabTwo", floorPlanTabLabels.two),
    three: text("floorplans", "tabThree", floorPlanTabLabels.three),
    penthouse: text("floorplans", "tabPenthouse", floorPlanTabLabels.penthouse),
  };
  // The logo of the hero alone, where the editor saved one; else the white logo.
  const logoWhite = media("brand", "logoWhite", "/assets/brand/logo-stacked-white.png");
  const logoBlack = media("brand", "logoBlack", "/assets/brand/logo-stacked-black.png");
  const heroLogo = media("brand", "heroLogo", logoWhite);
  const markWhite = media("brand", "markWhite", "/assets/brand/s-mark-white.png");
  const markBlack = media("brand", "markBlack", "/assets/brand/s-mark-black.png");
  const introImage = media("brand", "intro", "/assets/hero/sxs%20without%20bg.png");
  // The building of the opening screen (22 Dec 2026): shown unless the editor switched it off.
  const heroBuilding = sxsHeroBuilding(content.hero);
  const mapImage = media("brand", "map", "/assets/maps/mobile-driving-distances.png");
  // The same section's map on a computer (23 Dec 2026): a wide picture beside the text.
  const desktopMapImage = media("brand", "desktopMap", "/assets/maps/bukadra-dubai-regional-clean-light.webp");
  const galleryNote = text("gallery", "note", "see the balance");
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTransitioning, setMenuTransitioning] = useState(false);
  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("home");
  const [heroSlides, setHeroSlides] = useState({ current: 0, previous: heroScenes.length - 1 });
  const [activeCommunitySlide, setActiveCommunitySlide] = useState(0);
  const [activeFloorPlan, setActiveFloorPlan] = useState<FloorPlanKey>("three");
  const [activeFloorType, setActiveFloorType] = useState(0);
  const [selectedPaymentMilestone, setSelectedPaymentMilestone] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [activeAmenity, setActiveAmenity] = useState(0);
  const [mobileScrolled, setMobileScrolled] = useState(false);
  const [mobileProgress, setMobileProgress] = useState(0);
  const [mobileLightbox, setMobileLightbox] = useState<{ src: string; alt: string } | null>(null);
  const [paymentPlaying, setPaymentPlaying] = useState(false);
  const [leadSubmission, setLeadSubmission] = useState<{ source: string; state: "idle" | "submitting" | "success" | "error" }>({ source: "", state: "idle" });
  // One resting point per amenity, so the scroll settles with a picture whole, whatever the count;
  // each where it is on the page as it is, with the sections switched off taken out.
  const snapPoints = useMemo(() => liveSnapPoints(amenitySceneData.length, hiddenSections), [amenitySceneData.length, hiddenSections]);

  async function submitLead(event: FormEvent<HTMLFormElement>, source: "Register modal" | "Footer form") {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const interestSelect = form.elements.namedItem("TypeOfLead") as HTMLSelectElement | null;
    setLeadSubmission({ source, state: "submitting" });

    try {
      const fullName = String(formData.get("FullName") || "").trim();
      const email = String(formData.get("Email") || "").trim();
      const phone = String(formData.get("PhoneNumber") || "").trim();
      const chosen = interestSelect?.selectedIndex ?? -1;
      const interest = chosen >= 0 && englishInterestOptions[chosen] ? englishInterestOptions[chosen] : String(interestSelect?.selectedOptions[0]?.text ?? formData.get("TypeOfLead") ?? "seven x seven");
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fullName,
          email,
          phone,
          message: `seven x seven residence enquiry from the ${source}. Interest: ${interest}.`,
          interest,
          sourcePage: localeHref("/seven-x-seven", locale),
          ...(locale === "en" ? {} : { visitorLanguage: locale }),
          inquiryType: leadInquiryType,
          details: [
            { label: "Name", value: fullName },
            { label: "Email", value: email },
            { label: "Phone", value: phone },
            { label: "Interest", value: interest },
            { label: "Source", value: source },
            { label: "Landing page", value: window.location.href },
          ],
        }),
      });
      const result = await response.json().catch(() => ({})) as { id?: string };
      if (!response.ok) throw new Error("Unable to submit enquiry");
      // For Tag Manager: the form that was accepted, the choice and the submission's id.
      trackFormSuccess({ form: source === "Register modal" ? "sxs_register" : "sxs_footer", inquiryType: leadInquiryType, submissionId: result.id, locale, interest });
      form.reset();
      setLeadSubmission({ source, state: "success" });
      if (source === "Register modal") window.setTimeout(() => setInterestModalOpen(false), 900);
    } catch {
      setLeadSubmission({ source, state: "error" });
    }
  }
  const communityCarouselRef = useRef<HTMLDivElement>(null);
  const communitySlideRef = useRef(0);
  const siteRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const manifestoTextRef = useRef<HTMLParagraphElement>(null);
  const moodTrackRef = useRef<HTMLDivElement>(null);
  const galleryViewportRef = useRef<HTMLDivElement>(null);
  const galleryTrackRef = useRef<HTMLDivElement>(null);
  const galleryPercentRef = useRef<HTMLSpanElement>(null);
  const distanceHeadingRef = useRef<HTMLHeadingElement>(null);
  const distanceDescriptionRef = useRef<HTMLParagraphElement>(null);
  const distanceMapRef = useRef<HTMLDivElement>(null);
  const distanceDarkMapRef = useRef<HTMLDivElement>(null);
  const distanceGoogleMapsRef = useRef<{ light: google.maps.Map; dark: google.maps.Map } | null>(null);
  const paymentStatusPercentRef = useRef<HTMLElement>(null);
  const paymentStatusTitleRef = useRef<HTMLHeadingElement>(null);
  const paymentStatusDetailRef = useRef<HTMLParagraphElement>(null);
  const interestModalCloseRef = useRef<HTMLButtonElement>(null);
  const activeSectionRef = useRef("home");
  const snappingRef = useRef(false);
  const userScrollIntentRef = useRef(false);
  const scrollAnimationFrameRef = useRef<number | null>(null);
  const menuTransitionTimerRef = useRef<number | null>(null);
  // The floor-plan tab shown: the one picked, while it is on the page; else the first.
  const currentFloorPlan = floorPlanTabsList.includes(activeFloorPlan) ? activeFloorPlan : floorPlanTabsList[0];
  const activeTabLayouts = floorPlanLayouts[currentFloorPlan ?? "three"] ?? [];
  const floorPlan = activeTabLayouts[Math.min(activeFloorType, activeTabLayouts.length - 1)];
  useLayoutEffect(() => {
    const query = window.matchMedia("(max-width: 720px)");
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!isMobile) return;
    const onScroll = () => {
      const available = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      setMobileScrolled(window.scrollY > window.innerHeight * 0.72);
      setMobileProgress(Math.min((window.scrollY / available) * 100, 100));
      const marker = window.scrollY + window.innerHeight * 0.28;
      const sections = [...document.querySelectorAll<HTMLElement>(".mobile-public section[id], .mobile-public footer[id]")];
      const current = sections.reduce((nearest, section) => section.offsetTop <= marker ? section : nearest, sections[0]);
      if (current?.id && current.id !== activeSectionRef.current) {
        activeSectionRef.current = current.id;
        setActiveSection(current.id);
      }
    };
    const root = document.querySelector(".mobile-public");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const element = entry.target as HTMLElement;
        element.classList.add("is-visible");
      });
    }, { rootMargin: "8% 0px 0px", threshold: 0.01 });
    root?.querySelectorAll<HTMLElement>(".mobile-section").forEach((section) => observer.observe(section));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [isMobile]);

  useEffect(() => {
    if (!isMobile || !paymentPlaying) return;
    const timer = window.setInterval(() => {
      setSelectedPaymentMilestone((current) => {
        if (current >= livePaymentMilestones.length - 1) {
          setPaymentPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [isMobile, paymentPlaying]);

  useEffect(() => {
    if (!interestModalOpen) return;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setInterestModalOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    window.requestAnimationFrame(() => interestModalCloseRef.current?.focus());

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [interestModalOpen]);

  const animateScrollTo = (top: number, duration: number, onComplete?: () => void) => {
    if (scrollAnimationFrameRef.current !== null) {
      window.cancelAnimationFrame(scrollAnimationFrameRef.current);
    }

    const start = window.scrollY;
    const distance = top - start;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || Math.abs(distance) < 2) {
      window.scrollTo(0, top);
      scrollAnimationFrameRef.current = null;
      onComplete?.();
      return;
    }

    const startedAt = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min((now - startedAt) / duration, 1);
      const eased = elapsed < 0.5
        ? 4 * elapsed * elapsed * elapsed
        : 1 - Math.pow(-2 * elapsed + 2, 3) / 2;
      window.scrollTo(0, start + distance * eased);
      if (elapsed < 1) {
        scrollAnimationFrameRef.current = window.requestAnimationFrame(tick);
      } else {
        scrollAnimationFrameRef.current = null;
        onComplete?.();
      }
    };
    scrollAnimationFrameRef.current = window.requestAnimationFrame(tick);
  };

  const navigateFromMenu = (progress: number, targetId?: string) => {
    if (menuTransitioning) return;

    if (window.matchMedia("(max-width: 720px)").matches) {
      // A section the menu does not list (the target of a button's link) is found by its id.
      const section = navigationSections.find((item) => item.id === targetId)
        ?? (targetId ? { id: targetId, progress } : navigationSections.reduce((nearest, item) =>
          Math.abs(item.progress - progress) < Math.abs(nearest.progress - progress) ? item : nearest
        ));
      setMenuOpen(false);
      setMenuTransitioning(true);
      menuTransitionTimerRef.current = window.setTimeout(() => {
        const target = document.querySelector<HTMLElement>(`.mobile-public #${section.id}`);
        document.body.style.overflow = "";
        if (target) {
          // The header stands over the page: its own height, read as it is (it is 136px since the phone design of November 2026, not the 63px the first design had).
          const headerOffset = document.querySelector<HTMLElement>(".mobile-site-header")?.offsetHeight ?? 63;
          target.classList.add("is-visible");
          const previousScrollBehavior = document.documentElement.style.scrollBehavior;
          document.documentElement.style.scrollBehavior = "auto";
          window.scrollTo(0, target.offsetTop - headerOffset);
          window.requestAnimationFrame(() => {
            document.documentElement.style.scrollBehavior = previousScrollBehavior;
          });
        }
        setMenuTransitioning(false);
        menuTransitionTimerRef.current = null;
      }, 500);
      return;
    }

    const stage = stageRef.current;
    if (!stage) return;

    setMenuOpen(false);
    setMenuTransitioning(true);
    userScrollIntentRef.current = false;
    snappingRef.current = true;

    if (scrollAnimationFrameRef.current !== null) {
      window.cancelAnimationFrame(scrollAnimationFrameRef.current);
      scrollAnimationFrameRef.current = null;
    }

    menuTransitionTimerRef.current = window.setTimeout(() => {
      const stageTop = window.scrollY + stage.getBoundingClientRect().top;
      // The entry's place in the designed numbers, as a position on the page as it is.
      window.scrollTo(0, stageTop + sxsLiveProgress(progress, hiddenSections) * window.innerHeight);
      setMenuTransitioning(false);
      menuTransitionTimerRef.current = null;
      window.requestAnimationFrame(() => {
        snappingRef.current = false;
        window.dispatchEvent(new Event("scroll"));
      });
    }, 500);
  };

  /// Where a button leads when its link is a section of this page: the section's
  /// own place in the scroll, found by its id where the menu lists it.
  const openSection = (id: string) => navigateFromMenu(
    navigationSections.find((section) => section.id === id)?.progress ?? sectionNavigation.find((section) => section.id === id)?.progress ?? 0,
    id
  );

  const selectCommunitySlide = (index: number) => {
    const nextIndex = (index + communitySceneData.length) % communitySceneData.length;
    communitySlideRef.current = nextIndex;
    setActiveCommunitySlide(nextIndex);
  };

  const selectPaymentMilestone = (index: number) => {
    const milestone = livePaymentMilestones[index];
    setSelectedPaymentMilestone(index);
    if (paymentStatusPercentRef.current) paymentStatusPercentRef.current.textContent = `${milestone.percent}%`;
    if (paymentStatusTitleRef.current) paymentStatusTitleRef.current.textContent = milestone.title;
    if (paymentStatusDetailRef.current) paymentStatusDetailRef.current.textContent = milestone.detail;
  };

  useLayoutEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    const resetScroll = () => window.scrollTo(0, 0);
    window.addEventListener("beforeunload", resetScroll);
    return () => {
      window.removeEventListener("beforeunload", resetScroll);
      if (scrollAnimationFrameRef.current !== null) {
        window.cancelAnimationFrame(scrollAnimationFrameRef.current);
      }
      if (menuTransitionTimerRef.current !== null) {
        window.clearTimeout(menuTransitionTimerRef.current);
      }
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroSlides(({ current }) => ({
        previous: current,
        current: (current + 1) % heroScenes.length
      }));
    }, 10000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen || menuTransitioning ? "hidden" : "";
    const closeMenu = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeMenu);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", closeMenu);
    };
  }, [menuOpen, menuTransitioning]);

  useEffect(() => {
    if (isMobile) return;
    const stage = stageRef.current;
    if (!stage) return;

    let settleTimer = 0;

    const markUserScroll = (event?: Event) => {
      if (event?.defaultPrevented) return;
      if (event?.target instanceof Element && event.target.closest(".community-carousel")) return;
      if (scrollAnimationFrameRef.current !== null) {
        window.cancelAnimationFrame(scrollAnimationFrameRef.current);
        scrollAnimationFrameRef.current = null;
      }
      snappingRef.current = false;
      userScrollIntentRef.current = true;
    };

    const markKeyboardScroll = (event: KeyboardEvent) => {
      if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) {
        markUserScroll();
      }
    };

    const settleScroll = () => {
      if (menuOpen || snappingRef.current || !userScrollIntentRef.current) return;
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        const stageTop = window.scrollY + stage.getBoundingClientRect().top;
        const liveProgress = (window.scrollY - stageTop) / Math.max(window.innerHeight, 1);
        if (liveProgress < -0.05 || liveProgress > sxsStageLength(hiddenSections) + 0.05) return;
        // The ranges below are the designed ones: read the scroll there. The resting points are
        // the page's own (a hidden stretch taken out), so they are compared with where the scroll is.
        const rawProgress = sxsDesignedProgress(liveProgress, hiddenSections);
        if (rollbackFreeRanges.some(([start, end]) => rawProgress > start && rawProgress < end)) {
          userScrollIntentRef.current = false;
          return;
        }

        const target = snapPoints.reduce((nearest, point) =>
          Math.abs(point - liveProgress) < Math.abs(nearest - liveProgress) ? point : nearest
        );
        if (Math.abs(target - liveProgress) < 0.012) {
          userScrollIntentRef.current = false;
          return;
        }

        userScrollIntentRef.current = false;
        snappingRef.current = true;
        animateScrollTo(stageTop + target * window.innerHeight, 1450, () => {
          snappingRef.current = false;
        });
      }, 180);
    };

    window.addEventListener("scroll", settleScroll, { passive: true });
    window.addEventListener("wheel", markUserScroll, { passive: true });
    window.addEventListener("touchstart", markUserScroll, { passive: true });
    window.addEventListener("keydown", markKeyboardScroll);
    return () => {
      window.clearTimeout(settleTimer);
      window.removeEventListener("scroll", settleScroll);
      window.removeEventListener("wheel", markUserScroll);
      window.removeEventListener("touchstart", markUserScroll);
      window.removeEventListener("keydown", markKeyboardScroll);
    };
  }, [menuOpen, isMobile, snapPoints, hiddenSections]);

  useEffect(() => {
    if (isMobile) return;
    const mapElement = distanceMapRef.current;
    const darkMapElement = distanceDarkMapRef.current;
    if (!mapElement || !darkMapElement) {
      return;
    }

    let cancelled = false;
    let mapInstance: google.maps.Map | null = null;
    let darkMapInstance: google.maps.Map | null = null;
    let overlays: google.maps.OverlayView[] = [];
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) return;

    const loadGoogleMaps = () => {
      if (window.google?.maps) {
        return Promise.resolve();
      }

      const existingScript = document.querySelector<HTMLScriptElement>("script[data-seven-google-maps]");
      if (existingScript) {
        return new Promise<void>((resolve, reject) => {
          existingScript.addEventListener("load", () => resolve(), { once: true });
          existingScript.addEventListener("error", () => reject(new Error("Google Maps failed to load")), { once: true });
        });
      }

      return new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.dataset.sevenGoogleMaps = "true";
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&v=weekly&loading=async`;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Google Maps failed to load"));
        document.head.appendChild(script);
      });
    };

    void loadGoogleMaps()
      .then(() => {
        if (cancelled || !distanceMapRef.current || !distanceDarkMapRef.current) {
          return;
        }

        class DistancePlaceOverlay extends google.maps.OverlayView {
          private anchor: HTMLDivElement | null = null;

          constructor(
            private readonly position: google.maps.LatLng,
            private readonly place: (typeof liveDistancePlaces)[number]
          ) {
            super();
          }

          onAdd() {
            const anchor = document.createElement("div");
            anchor.className = "distance-place-anchor";
            anchor.innerHTML = `<div class="distance-place" data-reveal="${this.place.reveal}"><i></i><span>${this.place.name}</span><small>${this.place.minutes}</small></div>`;
            this.anchor = anchor;
            this.getPanes()?.overlayLayer.appendChild(anchor);
          }

          draw() {
            const point = this.getProjection().fromLatLngToDivPixel(this.position);
            if (!point || !this.anchor) {
              return;
            }
            this.anchor.style.transform = `translate3d(${point.x - 4}px, ${point.y - 4}px, 0)`;
          }

          onRemove() {
            this.anchor?.remove();
            this.anchor = null;
          }
        }

        class DistanceAreaOverlay extends google.maps.OverlayView {
          private anchor: HTMLDivElement | null = null;

          constructor(
            private readonly position: google.maps.LatLng,
            private readonly label: string
          ) {
            super();
          }

          onAdd() {
            const anchor = document.createElement("div");
            anchor.className = "distance-area-label";
            anchor.textContent = this.label;
            this.anchor = anchor;
            this.getPanes()?.overlayLayer.appendChild(anchor);
          }

          draw() {
            const point = this.getProjection().fromLatLngToDivPixel(this.position);
            if (!point || !this.anchor) {
              return;
            }
            this.anchor.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) translate(-50%, -50%)`;
          }

          onRemove() {
            this.anchor?.remove();
            this.anchor = null;
          }
        }

        const sharedMapOptions: google.maps.MapOptions = {
          center: residenceCoordinates,
          zoom: 14.5,
          isFractionalZoomEnabled: true,
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: "none",
          keyboardShortcuts: false
        };

        darkMapInstance = new google.maps.Map(distanceDarkMapRef.current, {
          ...sharedMapOptions,
          backgroundColor: "#050606",
          styles: [
            { elementType: "labels", stylers: [{ visibility: "off" }] },
            { featureType: "poi", stylers: [{ visibility: "off" }] },
            { featureType: "transit", stylers: [{ visibility: "off" }] },
            { featureType: "administrative", elementType: "geometry", stylers: [{ visibility: "off" }] },
            { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#050606" }] },
            { featureType: "road", elementType: "geometry", stylers: [{ color: "#414440" }] },
            { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#656963" }] },
            { featureType: "water", elementType: "geometry", stylers: [{ color: "#0c0f0f" }] }
          ]
        });

        mapInstance = new google.maps.Map(distanceMapRef.current, {
          ...sharedMapOptions,
          backgroundColor: "#f3f3ef",
          styles: [
            { elementType: "labels", stylers: [{ visibility: "off" }] },
            { featureType: "poi", stylers: [{ visibility: "off" }] },
            { featureType: "transit", stylers: [{ visibility: "off" }] },
            { featureType: "administrative.country", elementType: "labels", stylers: [{ visibility: "off" }] },
            { featureType: "administrative.province", elementType: "labels", stylers: [{ visibility: "off" }] },
            { featureType: "administrative.neighborhood", elementType: "labels", stylers: [{ visibility: "off" }] },
            { featureType: "administrative.land_parcel", elementType: "labels", stylers: [{ visibility: "off" }] },
            { featureType: "road", elementType: "labels", stylers: [{ visibility: "off" }] },
            { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#f3f3ef" }] },
            { featureType: "administrative", elementType: "geometry", stylers: [{ visibility: "off" }] },
            { featureType: "road", elementType: "geometry", stylers: [{ color: "#b8bab6" }] },
            { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#969995" }] },
            { featureType: "water", elementType: "geometry", stylers: [{ color: "#d8dcdb" }] }
          ]
        });
        distanceGoogleMapsRef.current = { light: mapInstance, dark: darkMapInstance };

        overlays = liveDistancePlaces.map((place) => {
          const overlay = new DistancePlaceOverlay(new google.maps.LatLng(place.lat, place.lng), place);
          overlay.setMap(mapInstance);
          return overlay;
        });
        overlays.push(
          ...distanceAreaLabels.map((area) => {
            const overlay = new DistanceAreaOverlay(new google.maps.LatLng(area.lat, area.lng), sxsWord(locale, area.name));
            overlay.setMap(mapInstance);
            return overlay;
          }),
          ...distanceAreaLabels.map((area) => {
            const overlay = new DistanceAreaOverlay(new google.maps.LatLng(area.lat, area.lng), sxsWord(locale, area.name));
            overlay.setMap(darkMapInstance);
            return overlay;
          })
        );

        google.maps.event.addListenerOnce(mapInstance, "idle", () => {
          window.dispatchEvent(new Event("scroll"));
        });
      })
      .catch((error: unknown) => {
        console.error("Unable to initialize the distance map", error);
        mapElement.dataset.mapError = "true";
      });

    const refreshMap = () => {
      if (!mapInstance) {
        return;
      }
      google.maps.event.trigger(mapInstance, "resize");
      mapInstance.setCenter(residenceCoordinates);
      if (darkMapInstance) {
        google.maps.event.trigger(darkMapInstance, "resize");
        darkMapInstance.setCenter(residenceCoordinates);
      }
    };
    window.addEventListener("resize", refreshMap);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", refreshMap);
      overlays.forEach((overlay) => overlay.setMap(null));
      overlays = [];
      distanceGoogleMapsRef.current = null;
    };
  }, [isMobile]);

  useEffect(() => {
    if (isMobile) return;
    const carousel = communityCarouselRef.current;
    if (!carousel) {
      return;
    }

    let wheelTotal = 0;
    let wheelLocked = false;
    let unlockTimer = 0;

    const handleWheel = (event: WheelEvent) => {
      const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      const direction = Math.sign(delta);
      const current = communitySlideRef.current;
      const canChange = direction > 0 ? current < communitySceneData.length - 1 : direction < 0 && current > 0;

      if (!direction || !canChange) {
        wheelTotal = 0;
        return;
      }

      event.preventDefault();
      if (wheelLocked) {
        return;
      }

      wheelTotal += delta;
      if (Math.abs(wheelTotal) < 36) {
        return;
      }

      selectCommunitySlide(current + direction);
      wheelTotal = 0;
      wheelLocked = true;
      unlockTimer = window.setTimeout(() => {
        wheelLocked = false;
      }, 760);
    };

    carousel.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      window.clearTimeout(unlockTimer);
      carousel.removeEventListener("wheel", handleWheel);
    };
  }, [isMobile]);

  useEffect(() => {
    if (isMobile) return;
    const site = siteRef.current;
    const stage = stageRef.current;
    if (!site || !stage) {
      return;
    }

    let frame = 0;

    const updateFoldProgress = () => {
      frame = 0;
      const stageRect = stage.getBoundingClientRect();
      const mobileLayout = window.matchMedia("(max-width: 720px)").matches;
      const mastheadHeight = window.innerHeight * (mobileLayout ? 0.36 : 0.25);
      const apartmentImageHeight = window.innerHeight - mastheadHeight;
      const openingLeftNaturalWidth = apartmentImageHeight * (1123 / 721);
      const openingRightNaturalWidth = apartmentImageHeight * (600 / 741);
      const openingPairScale = Math.max(
        window.innerWidth / (openingLeftNaturalWidth + openingRightNaturalWidth),
        1
      );
      const openingLeftWidth = openingLeftNaturalWidth * openingPairScale;
      const openingRightWidth = openingRightNaturalWidth * openingPairScale;
      const captionImageRatioA = mobileLayout ? 0.76 : 0.82;
      const captionImageRatioB = mobileLayout ? 0.66 : 0.72;
      // Where the scroll is on the page, in screens, and where that is in the designed numbers
      // every stage below is written against (src/lib/sxs-content.ts): the same value while no
      // section is switched off under "Sections on this page".
      const liveProgress = Math.min(Math.max(-stageRect.top / Math.max(window.innerHeight, 1), 0), sxsStageLength(hiddenSections));
      const rawProgress = sxsDesignedProgress(liveProgress, hiddenSections);
      const progress = Math.min(rawProgress, 1);
      const aboutProgress = Math.min(Math.max(rawProgress - 1, 0), 1);
      const aboutContentProgress = Math.min(Math.max((rawProgress - 1.82) / 0.18, 0), 1);
      const aboutPaperProgress = Math.min(Math.max((aboutProgress - 0.08) / 0.92, 0), 1);
      const manifestoProgress = Math.min(Math.max(rawProgress - 2, 0), 1);
      const moodEntryProgress = Math.min(Math.max(rawProgress - 3, 0), 1);
      const moodRightProgress = Math.min(Math.max((moodEntryProgress - 0.45) / 0.55, 0), 1);
      const moodHorizontalProgress = Math.min(Math.max((rawProgress - 4) / 3.4, 0), 1);
      const apartmentsMastheadProgress = Math.min(Math.max((rawProgress - 3.45) / 0.35, 0), 1);
      const moodClosingProgress = Math.min(Math.max((rawProgress - 7.4) / 0.4, 0), 1);
      const moodClosingEased = moodClosingProgress * moodClosingProgress * (3 - 2 * moodClosingProgress);
      const galleryRevealProgress = Math.min(Math.max(rawProgress - 7.8, 0), 1);
      const galleryScrollProgress = Math.min(Math.max((rawProgress - 8.8) / 5.5, 0), 1);
      const exteriorRevealProgress = Math.min(Math.max(rawProgress - 14.3, 0), 1);
      const amenitiesRevealProgress = Math.min(Math.max(rawProgress - 15.3, 0), 1);
      const amenitiesSequenceProgress = Math.min(Math.max((rawProgress - 16.3) / 5, 0), 1);
      const communityRevealProgress = Math.min(Math.max(rawProgress - 21.3, 0), 1);
      const distanceRevealProgress = Math.min(Math.max(rawProgress - 22.3, 0), 1);
      const distanceTypingProgress = distanceRevealProgress;
      // The dark map slide with the centred residence badge was removed at the
      // client's request (2026-11-16), together with its 4.2 screens of scroll.
      // Floor plans now follow the location copy directly.
      const distanceMapProgress = 0;
      const distanceMarkerProgress = 0;
      const distanceLightProgress = 0;
      const distanceZoomProgress = distanceLightProgress;
      const floorPlanRevealProgress = Math.min(Math.max(rawProgress - 23.3, 0), 1);
      const paymentRevealProgress = Math.min(Math.max(rawProgress - 24.3, 0), 1);
      const paymentSequenceProgress = Math.min(Math.max((rawProgress - 25.3) / 5, 0), 1);
      const footerRevealProgress = Math.min(Math.max(rawProgress - 30.3, 0), 1);
      // With every section switched off the menu lists nothing, and the opening screen stays the active one.
      const nextActiveSection = navigationSections.length ? navigationSections.reduce((nearest, section) =>
        Math.abs(section.progress - rawProgress) < Math.abs(nearest.progress - rawProgress) ? section : nearest
      ).id : "home";
      if (nextActiveSection !== activeSectionRef.current) {
        activeSectionRef.current = nextActiveSection;
        setActiveSection(nextActiveSection);
      }
      const typingProgress = Math.min(Math.max((manifestoProgress - 0.48) / 0.52, 0), 1);
      const manifestoTextOpacity = Math.min(Math.max((manifestoProgress - 0.46) / 0.08, 0), 1);
      const logoDarkProgress = Math.min(Math.max((aboutProgress - 0.68) / 0.18, 0), 1);
      const logoTopSpacing = Math.min(Math.max(window.innerWidth * 0.03, 28), 40);
      const logoTravel = window.innerHeight - (Math.min(Math.max(window.innerWidth * 0.1, 86), 148) + logoTopSpacing);
      // Where the logo comes to rest at the top-left once the first screen has scrolled past. The
      // contact section starts below it (sxs.css reads this; client feedback, 22 Dec 2026).
      const logoFlight = site.querySelector<HTMLElement>(".hero-logo-flight");
      if (logoFlight) {
        site.style.setProperty("--logo-rest-bottom", `${Math.round(window.innerHeight - parseFloat(window.getComputedStyle(logoFlight).bottom) - logoTravel)}px`);
      }

      site.style.setProperty("--fold-progress", progress.toFixed(4));
      site.style.setProperty("--video-y", `${(1 - progress) * 100}%`);
      site.style.setProperty("--video-lock-y", `${(progress - 1) * 100}%`);
      site.style.setProperty("--about-y", `${(1 - aboutProgress) * 100}%`);
      site.style.setProperty("--about-lock-y", `${(aboutProgress - 1) * 100}%`);
      site.style.setProperty("--about-paper-opacity", aboutPaperProgress.toFixed(4));
      site.style.setProperty("--about-paper-inset", `${((1 - aboutPaperProgress) * 100).toFixed(2)}%`);
      site.style.setProperty("--about-content-opacity", aboutContentProgress.toFixed(4));
      site.style.setProperty("--about-content-y", `${(1 - aboutContentProgress) * 18}px`);
      site.style.setProperty("--manifesto-y", `${(1 - manifestoProgress) * 100}%`);
      site.style.setProperty("--manifesto-lock-y", `${(manifestoProgress - 1) * 100}%`);
      site.style.setProperty("--manifesto-progress", manifestoProgress.toFixed(4));
      site.style.setProperty("--manifesto-text-opacity", manifestoTextOpacity.toFixed(4));
      site.style.setProperty("--mood-left-y", `${(1 - moodEntryProgress) * 100}%`);
      site.style.setProperty("--mood-right-y", `${(1 - moodRightProgress) * 100}%`);
      site.style.setProperty("--mood-entry-opacity", Math.min(moodEntryProgress * 4, 1).toFixed(4));
      site.style.setProperty("--apartments-image-height", `${apartmentImageHeight.toFixed(2)}px`);
      site.style.setProperty("--mood-opening-left-width", `${openingLeftWidth.toFixed(2)}px`);
      site.style.setProperty("--mood-opening-right-width", `${openingRightWidth.toFixed(2)}px`);
      site.style.setProperty("--mood-opening-width", `${(openingLeftWidth + openingRightWidth).toFixed(2)}px`);
      site.style.setProperty("--mood-portrait-width", `${(apartmentImageHeight * (600 / 741)).toFixed(2)}px`);
      site.style.setProperty("--mood-step-a-width", `${(apartmentImageHeight * captionImageRatioA * (600 / 741)).toFixed(2)}px`);
      site.style.setProperty("--mood-step-b-width", `${(apartmentImageHeight * captionImageRatioB * (600 / 741)).toFixed(2)}px`);
      site.style.setProperty("--mood-step-a-image-height", `${(apartmentImageHeight * captionImageRatioA).toFixed(2)}px`);
      site.style.setProperty("--mood-step-b-image-height", `${(apartmentImageHeight * captionImageRatioB).toFixed(2)}px`);
      site.style.setProperty("--mood-step-a-caption-height", `${(apartmentImageHeight * (1 - captionImageRatioA)).toFixed(2)}px`);
      site.style.setProperty("--mood-step-b-caption-height", `${(apartmentImageHeight * (1 - captionImageRatioB)).toFixed(2)}px`);
      site.style.setProperty("--mood-final-width", `${(apartmentImageHeight * (1123 / 687)).toFixed(2)}px`);
      site.style.setProperty("--mood-closing-full-width", `${(window.innerHeight * (1123 / 687)).toFixed(2)}px`);
      site.style.setProperty("--apartments-masthead-opacity", apartmentsMastheadProgress.toFixed(4));
      site.style.setProperty("--mood-closing-opacity", rawProgress >= 7.4 ? "1" : "0");
      site.style.setProperty("--mood-closing-clip-top", `${((1 - moodClosingEased) * mastheadHeight).toFixed(2)}px`);
      const moodClosingCoverHeight = Math.max(window.innerHeight, window.innerWidth * (687 / 1123));
      site.style.setProperty(
        "--mood-closing-bg-height",
        `${(apartmentImageHeight + (moodClosingCoverHeight - apartmentImageHeight) * moodClosingEased).toFixed(2)}px`
      );

      const moodTrack = moodTrackRef.current;
      if (moodTrack) {
        const trackTravel = Math.max(moodTrack.scrollWidth - window.innerWidth, 0);
        site.style.setProperty("--mood-track-x", `${(-trackTravel * moodHorizontalProgress).toFixed(2)}px`);

        moodTrack
          .querySelectorAll<HTMLElement>(".mood-panel-captioned, .mood-panel-editorial")
          .forEach((panel) => {
            const rect = panel.getBoundingClientRect();
            const visibleWidth = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
            const visibleRatio = rect.width > 0 ? visibleWidth / rect.width : 0;
            const captionVisibility = Math.min(Math.max((visibleRatio - 0.38) / 0.34, 0), 1);
            panel.style.setProperty("--mood-caption-opacity", captionVisibility.toFixed(4));
          });
      }
      site.style.setProperty("--gallery-y", `${(1 - galleryRevealProgress) * 100}%`);
      site.style.setProperty("--gallery-lock-y", `${(galleryRevealProgress - 1) * 100}%`);
      site.style.setProperty("--exterior-x", `${(1 - exteriorRevealProgress) * 100}%`);
      site.style.setProperty("--exterior-lock-x", `${(exteriorRevealProgress - 1) * 100}%`);
      site.style.setProperty("--amenities-y", `${(1 - amenitiesRevealProgress) * 100}%`);
      site.style.setProperty("--amenities-lock-y", `${(amenitiesRevealProgress - 1) * 100}%`);
      site.style.setProperty("--amenities-progress", amenitiesSequenceProgress.toFixed(4));
      site.style.setProperty("--community-y", `${(1 - communityRevealProgress) * 100}%`);
      site.style.setProperty("--community-lock-y", `${(communityRevealProgress - 1) * 100}%`);
      site.style.setProperty("--distance-x", `${(1 - distanceRevealProgress) * 100}%`);
      site.style.setProperty("--distance-lock-x", `${(distanceRevealProgress - 1) * 100}%`);
      site.style.setProperty("--distance-copy-x", `${(-distanceMapProgress * 112).toFixed(2)}%`);
      const distanceMapStart = mobileLayout ? 88 : 50;
      site.style.setProperty("--distance-map-x", `${((1 - distanceMapProgress) * distanceMapStart).toFixed(2)}%`);
      site.style.setProperty("--distance-marker-progress", distanceMarkerProgress.toFixed(4));
      // Client direction (batch: seven-x-seven page): the light Google-map
      // takeover read as a flat gray screen, so the location phase now keeps
      // the dark map and its white marker for the whole stretch. The light
      // radius, marker flip and theme stay pinned to the dark state.
      site.style.setProperty("--distance-light-radius", "0vmax");
      site.style.setProperty("--distance-light-progress", "0");
      site.style.setProperty("--distance-light-theme", "0");
      site.style.setProperty("--distance-area-opacity", (0.32 + (1 - distanceLightProgress) * 0.68).toFixed(4));
      site.style.setProperty("--floor-plan-y", `${(1 - floorPlanRevealProgress) * 100}%`);
      site.style.setProperty("--floor-plan-lock-y", `${(floorPlanRevealProgress - 1) * 100}%`);
      site.style.setProperty("--payment-y", `${(1 - paymentRevealProgress) * 100}%`);
      site.style.setProperty("--payment-lock-y", `${(paymentRevealProgress - 1) * 100}%`);

      const paymentStep = paymentSequenceProgress * livePaymentMilestones.length;
      const paymentStepIndex = Math.min(Math.floor(paymentStep), livePaymentMilestones.length - 1);
      const paymentStepFraction = Math.min(paymentStep - paymentStepIndex, 1);
      const paymentTotals = livePaymentMilestones.reduce<number[]>((totals, milestone) => {
        totals.push((totals.at(-1) ?? 0) + milestone.percent);
        return totals;
      }, []);
      const paymentBefore = paymentStepIndex === 0 ? 0 : paymentTotals[paymentStepIndex - 1];
      const paymentPaid = paymentBefore + livePaymentMilestones[paymentStepIndex].percent * paymentStepFraction;
      site.style.setProperty("--payment-paid", `${paymentPaid.toFixed(2)}%`);
      site.style.setProperty("--payment-mark-x", `${paymentPaid.toFixed(2)}%`);
      site.style.setProperty("--payment-mark-rotation", `${(paymentSequenceProgress * 1080).toFixed(2)}deg`);
      site.style.setProperty("--footer-x", `${(1 - footerRevealProgress) * 100}%`);
      site.style.setProperty("--footer-lock-x", `${(footerRevealProgress - 1) * 100}%`);

      const paymentStatus = livePaymentMilestones[paymentStepIndex];
      if (paymentStatusPercentRef.current) paymentStatusPercentRef.current.textContent = `${paymentStatus.percent}%`;
      if (paymentStatusTitleRef.current) paymentStatusTitleRef.current.textContent = paymentStatus.title;
      if (paymentStatusDetailRef.current) paymentStatusDetailRef.current.textContent = paymentStatus.detail;
      site.querySelectorAll<HTMLElement>(".payment-milestone").forEach((milestone, index) => {
        const revealAt = index / livePaymentMilestones.length;
        const milestoneProgress = Math.min(Math.max((paymentSequenceProgress - revealAt) * livePaymentMilestones.length, 0), 1);
        milestone.style.setProperty("--milestone-progress", milestoneProgress.toFixed(4));
        milestone.dataset.active = index === paymentStepIndex ? "true" : "false";
      });

      const distanceMaps = distanceGoogleMapsRef.current;
      if (distanceMaps) {
        const easedZoomProgress = 1 - Math.pow(1 - distanceZoomProgress, 3);
        const camera = {
          center: residenceCoordinates,
          zoom: 14.5 - easedZoomProgress * 3.5
        };
        distanceMaps.light.moveCamera(camera);
        distanceMaps.dark.moveCamera(camera);
      }

      const amenityVisuals = site.querySelectorAll<HTMLElement>(".amenity-visual");
      amenityVisuals.forEach((visual, index) => {
        const transitionCount = amenitySceneData.length - 1;
        const localProgress = index === 0 ? 1 : Math.min(Math.max(amenitiesSequenceProgress * transitionCount - (index - 1), 0), 1);
        visual.style.setProperty("--amenity-wipe", `${((1 - localProgress) * 100).toFixed(2)}%`);
      });
      const activeAmenityScene = Math.min(
        Math.round(amenitiesSequenceProgress * (amenitySceneData.length - 1)),
        amenitySceneData.length - 1
      );
      site.querySelectorAll<HTMLElement>(".amenity-grid-item").forEach((item) => {
        item.dataset.active = Number(item.dataset.scene) === activeAmenityScene ? "true" : "false";
      });

      const headingCharacters = distanceHeadingRef.current?.querySelectorAll<HTMLElement>(".distance-character");
      const descriptionCharacters = distanceDescriptionRef.current?.querySelectorAll<HTMLElement>(".distance-character");
      const headingTypingProgress = Math.min(distanceTypingProgress / 0.36, 1);
      const descriptionTypingProgress = Math.min(Math.max((distanceTypingProgress - 0.34) / 0.66, 0), 1);
      [
        { characters: headingCharacters, progress: headingTypingProgress },
        { characters: descriptionCharacters, progress: descriptionTypingProgress }
      ].forEach(({ characters, progress: characterProgress }) => {
        if (!characters?.length) {
          return;
        }
        const activeIndex = characterProgress >= 0.999 ? characters.length : Math.floor(characterProgress * characters.length);
        characters.forEach((character, index) => {
          character.dataset.state = index < activeIndex ? "revealed" : index === activeIndex ? "active" : "hidden";
        });
      });

      site.querySelectorAll<HTMLElement>(".distance-place").forEach((place) => {
        const revealAt = Number(place.dataset.reveal ?? 0);
        const placeProgress = Math.min(Math.max((distanceLightProgress - revealAt) / 0.08, 0), 1);
        place.style.setProperty("--place-progress", placeProgress.toFixed(4));
      });

      const galleryViewport = galleryViewportRef.current;
      const galleryTrack = galleryTrackRef.current;
      if (galleryViewport && galleryTrack) {
        const galleryTravel = Math.max(galleryTrack.scrollHeight - galleryViewport.clientHeight, 0);
        site.style.setProperty("--gallery-track-y", `${(-galleryTravel * galleryScrollProgress).toFixed(2)}px`);
      }
      site.style.setProperty("--gallery-progress", galleryScrollProgress.toFixed(4));
      site.style.setProperty("--gallery-mark-x", `${(galleryScrollProgress * 100).toFixed(2)}%`);
      site.style.setProperty("--gallery-mark-rotation", `${(galleryScrollProgress * 720).toFixed(2)}deg`);
      if (galleryPercentRef.current) {
        galleryPercentRef.current.textContent = `${Math.round(galleryScrollProgress * 100)}%`;
      }
      site.style.setProperty("--logo-y", `${progress * -logoTravel}px`);
      site.style.setProperty("--logo-scale", (1 - progress * 0.22).toFixed(4));
      const moodLogoLightProgress = Math.min(Math.max((moodHorizontalProgress - 0.86) / 0.12, 0), 1);
      const galleryLogoLightProgress = Math.min(Math.max((galleryRevealProgress - 0.86) / 0.14, 0), 1);
      // The logo's colour follows the sections under it, and a section switched off leaves no
      // trace of its own stage: the light it would lend counts as not begun, and the section that
      // arrives in its place makes the change over its own arrival.
      const moodLight = shown("apartments") ? moodLogoLightProgress : 0;
      const galleryLight = shown("gallery") ? galleryLogoLightProgress : Math.min(Math.max((exteriorRevealProgress - 0.86) / 0.14, 0), 1);
      const communityLogoOpacity = Math.max(logoDarkProgress * (1 - Math.max(moodLight, galleryLight)), shown("community") ? communityRevealProgress : 0);
      const distanceLightAtLogo = Math.min(Math.max((distanceLightProgress - 0.86) / 0.14, 0), 1);
      // From the community on, each section that arrives sets the colour for its own background
      // over the last sixth of its arrival: dark on a light one (the floor plans), light on a dark
      // one (the location, the payment plan, the end of the page). A section switched off is
      // skipped, so its neighbour's arrival makes the change instead.
      let logoDarkOpacity = communityLogoOpacity;
      for (const [id, reveal, light] of [
        ["location", distanceRevealProgress, false],
        ["floor-plans", floorPlanRevealProgress, true],
        ["payment-plan", paymentRevealProgress, false],
        ["contact", footerRevealProgress, false],
      ] as const) {
        if (!shown(id)) continue;
        logoDarkOpacity += ((light ? 1 : 0) - logoDarkOpacity) * Math.min(Math.max((reveal - 0.82) / 0.18, 0), 1);
      }
      site.style.setProperty("--logo-dark-opacity", Math.max(logoDarkOpacity, distanceLightAtLogo).toFixed(4));

      const characters = manifestoTextRef.current?.querySelectorAll<HTMLElement>(".manifesto-character");
      if (characters?.length) {
        const activeIndex = typingProgress >= 0.999 ? characters.length : Math.floor(typingProgress * characters.length);
        characters.forEach((character, index) => {
          character.dataset.state = index < activeIndex ? "revealed" : index === activeIndex ? "active" : "hidden";
        });
      }
    };

    const requestUpdate = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(updateFoldProgress);
      }
    };

    updateFoldProgress();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
    };
  }, [isMobile, hiddenSections]);

  if (isMobile) {
    return (
      <MobilePublicSite
        preview={preview}
        locale={locale}
        switcherLocales={switcherLocales}
        hidden={hiddenSections}
        heroScenes={heroScenes}
        heroIndex={heroSlides.current}
        onHeroChange={(index) => setHeroSlides(({ current }) => ({ previous: current, current: index }))}
        heroEyebrow={text("hero", "eyebrow", "Meydan Horizon")}
        heroHeadline={text("hero", "headline", "luxury in balance")}
        heroBody={text("hero", "body", "Stillness and energy. Privacy and connection. Retreat and play. The home that offers you both.")}
        heroVideo={media("hero", "media", "/assets/hero/video-1788257574774.mp4")}
        aboutImage={media("about", "media", "/assets/hero/about-building-cleanup.png")}
        aboutHeadline={text("about", "headline", "the residences")}
        aboutBody={text("about", "body", "The city, within reach. Meydan Horizon keeps the city close. At home, water, greenery and open views reveal a calmer side of Dubai.")}
        aboutCta={aboutCta}
        factLabel={factLabel}
        factText={factText}
        manifesto={manifestoCopy}
        apartmentsHeadline={text("apartments", "headline", "more room, crafted with intent.")}
        apartmentsBody={text("apartments", "body", "One-, two- and three-bedroom residences built around space, function and ease.")}
        apartmentImages={interiorImages}
        apartmentsCta={apartmentsCta}
        apartmentsCtaLabel={apartmentsCtaLabel}
        galleryHeadline={text("gallery", "headline", "gallery")}
        galleryScenes={exteriorGalleryScenes}
        exteriorImage={media("exterior", "media", "/assets/hero/seven-x-seven-facade-evening.webp")}
        exteriorHeadline={text("exterior", "headline", "Discreetly different.")}
        exteriorBody={text("exterior", "body", "Behind its composed allure, seven x seven residences Meydan Horizon extends everyday life beyond the home, revealing a connected sequence of wellness, social and outdoor spaces for every side of you.")}
        exteriorCta={exteriorCta}
        exteriorCtaLabel={exteriorCtaLabel}
        exteriorNote={exteriorNote}
        amenitiesHeadline={text("amenities", "headline", "amenities")}
        amenitiesEyebrow={amenitiesEyebrow}
        amenities={amenitySceneData}
        activeAmenity={activeAmenity}
        onAmenityChange={setActiveAmenity}
        communityHeadline={text("community", "headline", "mohammed bin rashid city")}
        communityBody={text("community", "body", "MBR City brings together residential calm, new infrastructure, open landscapes and fast access to Dubai's central destinations.")}
        communityScenes={communitySceneData}
        activeCommunity={activeCommunitySlide}
        onCommunityChange={selectCommunitySlide}
        locationHeadline={distanceHeadingCopy}
        locationBody={distanceDescriptionCopy}
        distancePlaces={liveDistancePlaces}
        galleryNote={galleryNote}
        logo={logoWhite}
        headerLogo={heroLogo}
        markWhite={markWhite}
        markBlack={markBlack}
        mapImage={mapImage}
        // The floor plans as on a computer (22 Dec 2026): the tabs that have a layout, each with its chips.
        floorPlan={floorPlan}
        floorPlanTabs={floorPlanTabsList.map((key) => ({ key, label: floorPlanTabs[key] }))}
        floorPlanKey={currentFloorPlan ?? ""}
        onFloorPlanChange={(key) => { setActiveFloorPlan(key as FloorPlanKey); setActiveFloorType(0); }}
        floorPlanTypes={activeTabLayouts.map((layout, index) => String(layout.title || t(locale, "sxs.layoutType", { index: index + 1 })))}
        floorType={activeTabLayouts.length ? Math.min(activeFloorType, activeTabLayouts.length - 1) : 0}
        onFloorTypeChange={setActiveFloorType}
        paymentHeadline={text("payment", "headline", "a considered path to ownership")}
        paymentBody={text("payment", "body", "A structured payment plan from reservation through handover, aligned with construction progress.")}
        milestones={livePaymentMilestones}
        selectedMilestone={selectedPaymentMilestone}
        onMilestoneChange={setSelectedPaymentMilestone}
        paymentPlaying={paymentPlaying}
        onTogglePayment={() => setPaymentPlaying((playing) => !playing)}
        footerBody={text("footer", "body", "seven x seven sees luxury as the freedom to live your way.")}
        footerCopyright={text("footer", "copyright", "Copyright 2026 Kasumigaseki Properties Development")}
        registerHeadline={text("register", "headline", "make it yours")}
        registerBody={text("register", "body", "Explore availability, floor plans and purchase details with our team.")}
        interestOptions={interestOptions}
        consentCopy={consentCopy}
        communityCtaLabel={communityCtaLabel}
        communityCtaTarget={communityCtaTarget}
        paymentCtaLabel={paymentCtaLabel}
        paymentCtaTarget={paymentCtaTarget}
        contactBackground={media("footer", "background", "/assets/hero/seven-x-seven-facade-evening.webp")}
        secondaryCta={secondaryCta}
        submitCta={submitCta}
        onSubmitLead={submitLead}
        leadSubmission={leadSubmission}
        navigation={navigationSections}
        activeSection={activeSection}
        onOpenSection={openSection}
        menuOpen={menuOpen}
        menuTransitioning={menuTransitioning}
        onMenuToggle={() => setMenuOpen((open) => !open)}
        onNavigate={navigateFromMenu}
        modalOpen={interestModalOpen}
        onModalOpen={() => setInterestModalOpen(true)}
        onModalClose={() => setInterestModalOpen(false)}
        mobileScrolled={mobileScrolled}
        mobileProgress={mobileProgress}
        lightbox={mobileLightbox}
        onLightbox={setMobileLightbox}
      />
    );
  }

  // The stage is a screen shorter for every section switched off (the stylesheet reads the same variable).
  const stageStyle = hiddenSections.length ? ({ "--stage-screens": sxsStageLength(hiddenSections) + 1 } as CSSProperties) : undefined;
  return (
    <main className={`fresh-site intro-active${preview ? " is-cms-preview" : ""}`} ref={siteRef} style={stageStyle}>
      <div className="hero-logo-flight" aria-label="seven x seven">
        <div className="hero-logo-shell">
          <img className="hero-logo-image hero-logo-image-light" src={heroLogo} alt="" />
          <img className="hero-logo-image hero-logo-image-dark" src={logoBlack} alt="" />
        </div>
      </div>

      <button
        className="site-menu-toggle"
        type="button"
        aria-label={menuOpen ? t(locale, "sxs.closeNavigation") : t(locale, "sxs.openNavigation")}
        aria-expanded={menuOpen}
        aria-controls="site-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>

      <div className={`site-menu${menuOpen ? " is-open" : ""}`} aria-hidden={!menuOpen}>
        <img className="site-menu-brand" src={logoWhite} alt="seven x seven" />
        <nav id="site-navigation" aria-label={t(locale, "sxs.sections")}>
          <p>{t(locale, "sxs.exploreResidences")}</p>
          {navigationSections.map((section, index) => (
            <a
              className={activeSection === section.id ? "is-active" : ""}
              href={`#${section.id}`}
              tabIndex={menuOpen ? 0 : -1}
              aria-current={activeSection === section.id ? "location" : undefined}
              onClick={(event) => {
                event.preventDefault();
                navigateFromMenu(section.progress);
              }}
              key={section.id}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
               <strong>{section.label}</strong>
            </a>
          ))}
        </nav>
        {switcherLocales.length ? <LanguageSwitcher locale={locale} published={switcherLocales} variant="overlay" /> : null}
      </div>

      {menuTransitioning ? (
        <div className="menu-anchor-loader" role="status" aria-live="polite" aria-label={t(locale, "sxs.openingSelectedSection")}>
          <img src={markWhite} alt="" />
        </div>
      ) : null}

      {interestModalOpen ? (
        <div
          className="interest-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="interest-modal-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setInterestModalOpen(false);
          }}
        >
          <div className="interest-modal-media" aria-hidden="true" />
          <div className="interest-modal-card">
            <button
              className="interest-modal-close"
              type="button"
              aria-label={t(locale, "sxs.closeRegistrationForm")}
              onClick={() => setInterestModalOpen(false)}
              ref={interestModalCloseRef}
            >
              <X aria-hidden="true" />
            </button>
            <form className="interest-form" onSubmit={(event) => submitLead(event, "Register modal")}>
              <p>seven x seven residences</p>
               <h2 id="interest-modal-title">{text("register", "headline", "make it yours")}</h2>
               <p>{text("register", "body", "Explore availability, floor plans and purchase details with our team.")}</p>
               <input type="text" name="FullName" placeholder={t(locale, "sxs.fullName")} aria-label={t(locale, "sxs.fullName")} required />
               <input className="form-honeypot" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              <div className="interest-phone-field">
                <button type="button" aria-label={t(locale, "sxs.changeCountryCode")}>{t(locale, "sxs.uae")}</button>
                <input type="tel" name="PhoneNumber" placeholder="+971 123456789" aria-label={t(locale, "sxs.phoneNumber")} required />
              </div>
              <input type="email" name="Email" placeholder={t(locale, "sxs.emailAddress")} aria-label={t(locale, "sxs.emailAddress")} required />
              <select name="TypeOfLead" aria-label={t(locale, "sxs.interestedIn")} defaultValue="project-information">
                 {interestOptions.map((option, index) => <option value={`interest-${index}`} key={option}>{option}</option>)}
              </select>
               <button className="interest-submit everly-cta" type="submit" disabled={leadSubmission.source === "Register modal" && leadSubmission.state === "submitting"}>{leadSubmission.source === "Register modal" && leadSubmission.state === "submitting" ? t(locale, "sxs.sending") : submitCta}</button>
              {leadSubmission.source === "Register modal" && leadSubmission.state === "success" ? <small role="status">{formMessage(locale, "Thank you. Your enquiry has been received.", "form.success")}</small> : null}
              {leadSubmission.source === "Register modal" && leadSubmission.state === "error" ? <small role="alert">{formMessage(locale, "We could not submit your enquiry. Please try again.", "form.error")}</small> : null}
              <small>
                 {consentCopy} <a href={localeHref("/privacy-policy", locale)}>{t(locale, "sxs.privacyPolicy")}</a>.
              </small>
            </form>
          </div>
        </div>
      ) : null}

      <div className="scroll-stage" ref={stageRef} style={stageStyle}>
        <div className="stage-sticky">
          <div className="intro-loader" aria-hidden="true">
            <div className="intro-loader-mark">
              <img src={markWhite} alt="" />
            </div>
            {/* The building the opening brings in (22 Dec 2026): not there when the editor switched it off. */}
            {heroBuilding ? <img className="intro-loader-facade" src={introImage} alt="" /> : null}
          </div>

          <section className="fresh-hero" id="home" aria-label={t(locale, "sxs.heroReveal")}>
            <div className="fresh-hero-gallery">
              {heroScenes.map((image, index) => (
                <img
                  key={image.src}
                  className={`fresh-hero-image${index === heroSlides.current ? " is-active" : ""}${index === heroSlides.previous ? " is-previous" : ""}`}
                  src={image.src}
                  alt={image.alt}
                  style={
                    {
                      "--gallery-position": image.position
                    } as CSSProperties
                  }
                />
              ))}
            </div>
            <div className="hero-settle-content">
              <div className="hero-intro-copy">
                 <p className="hero-intro-kicker">{text("hero", "eyebrow", "Meydan Horizon")}</p>
                 <h1>{text("hero", "headline", "luxury in balance")}</h1>
                 <p className="hero-intro-note">{text("hero", "body", "Stillness and energy. Privacy and connection. Retreat and play. The home that offers you both.")}</p>
              </div>
            </div>
          </section>

          <section className="next-fold-reveal" aria-label={t(locale, "sxs.motionReveal")}>
            <video
              className="next-fold-video"
               src={media("hero", "media", "/assets/hero/video-1788257574774.mp4")}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
            />
          </section>

          {/* A section switched off under "Sections on this page" is not drawn, here and below (22 Dec 2026). */}
          {shown("about-sevenxseven") ? <>
          <section className="about-section about-reveal" id="about-sevenxseven" aria-label={t(locale, "sxs.aboutSection")}>
            <div className="about-reveal-pattern" aria-hidden="true" />
            <img
              className="about-reveal-image"
               src={media("about", "media", "/assets/hero/about-building-cleanup.png")}
              alt={t(locale, "sxs.aboutImageAlt")}
            />
            <div className="about-reveal-shade" aria-hidden="true" />
            <div className="about-reveal-content">
              <div className="about-grid">
                <div className="about-heading">
                   <h2>{text("about", "headline", "the residences")}</h2>
                </div>
                <div className="about-copy">
                   <p>{text("about", "body", "The city, within reach. Meydan Horizon keeps the city close. At home, water, greenery and open views reveal a calmer side of Dubai.")}</p>
                  {aboutCta ? <SectionCta className="about-reveal-cta everly-cta" label={secondaryCta} target={aboutCta} locale={locale} open={openSection} /> : null}
                </div>
              </div>
              <div className="about-image-fact">
                <p>{factLabel}</p>
                <h3>{factText}</h3>
              </div>
            </div>
          </section>

          <section className="manifesto-reveal" aria-label={t(locale, "sxs.privateLivingStatement")}>
            <div className="manifesto-surface" aria-hidden="true" />
          </section>
          <div className="manifesto-content">
             <p className="manifesto-text" ref={manifestoTextRef} aria-label={manifestoCopy}>
               {Array.from(manifestoCopy).map((character, index) => (
                <span className="manifesto-character" data-state="hidden" aria-hidden="true" key={`${character}-${index}`}>
                  {character}
                </span>
              ))}
            </p>
            <div className="manifesto-rule" aria-hidden="true">
              <span />
              <i>/</i>
              <span />
            </div>
          </div>
          </> : null}

          {shown("apartments") ? <>
          <section className="mood-gallery" id="apartments" aria-label={t(locale, "sxs.interiorMoodGallery")}>
            <header className="apartments-masthead">
              <h2>{t(locale, "sxs.interiors")}</h2>
              <div className="apartments-masthead-copy">
                 <h3>{text("apartments", "headline", "more room, crafted with intent.")}</h3>
                 <p>{text("apartments", "body", "One-, two- and three-bedroom residences built around space, function and ease.")}</p>
                {apartmentsCta ? <SectionCta className="everly-cta" label={apartmentsCtaLabel} target={apartmentsCta} locale={locale} open={openSection} /> : null}
              </div>
            </header>
            <div className="mood-track" ref={moodTrackRef}>
              <div className="mood-panel mood-panel-opening">
                <div className="mood-opening-left">
                  <img
                    src={interiorImages[0]?.src}
                    alt={interiorImages[0]?.alt}
                  />
                </div>
                <div className="mood-opening-right">
                  <img
                    src={interiorImages[1]?.src ?? interiorImages[0]?.src}
                    alt={interiorImages[1]?.alt || interiorImages[0]?.alt}
                  />
                </div>
              </div>
              {interiorImages.slice(2, interiorImages.length >= 3 ? -1 : undefined).map((image, index) => {
                // The rhythm is by place in the list: the second and fifth of these carry a
                // large line, the third and sixth a small one. A caption the editor wrote for a
                // picture stands in place of the designed line, and gives any other picture a
                // line of its own.
                const isTitlePanel = index === 1 || index === 4;
                const isEditorialPanel = index === 2 || index === 5;
                const designedCaption = index === 1 ? t(locale, "sxs.designedForYourPace") : index === 4 ? t(locale, "sxs.precisionYouCanFeel") : index === 2 ? t(locale, "sxs.slowMornings") : index === 5 ? t(locale, "sxs.oakAndWalnut") : "";
                const caption = image.caption || designedCaption;
                const captioned = isTitlePanel || isEditorialPanel || Boolean(image.caption);
                return (
                  <figure
                    className={`mood-panel mood-panel-portrait${captioned && !isEditorialPanel ? " mood-panel-short-a mood-panel-captioned" : ""}${isEditorialPanel ? " mood-panel-short-b mood-panel-editorial" : ""}`}
                    key={`${image.src}-${index}`}
                  >
                    <img src={image.src} alt={image.alt} />
                    {caption ? <figcaption>{caption}</figcaption> : null}
                  </figure>
                );
              })}
              {interiorImages.length >= 3 ? (
                <figure className="mood-panel mood-panel-closing">
                  <img
                    src={interiorImages[interiorImages.length - 1].src}
                    alt={interiorImages[interiorImages.length - 1].alt}
                  />
                </figure>
              ) : null}
            </div>
            <div className="mood-closing-wipe" aria-hidden="true" />
          </section>
          </> : null}

          {shown("gallery") ? <>
          <section className="vertical-gallery" id="gallery" aria-label={t(locale, "sxs.gallerySection")}>
            <div className="vertical-gallery-shell">
              <aside className="vertical-gallery-rail">
                <div className="vertical-gallery-title">
                   <h2>{text("gallery", "headline", "gallery")}</h2>
                   <p>{galleryNote}</p>
                  <div className="vertical-gallery-progress" aria-hidden="true">
                    <span className="vertical-gallery-progress-fill" />
                    <span className="vertical-gallery-percent" ref={galleryPercentRef}>0%</span>
                    <span className="vertical-gallery-progress-mark" />
                  </div>
                </div>
              </aside>
              <div className="vertical-gallery-viewport" ref={galleryViewportRef}>
                <div className="vertical-gallery-track" ref={galleryTrackRef}>
                  {exteriorGalleryScenes.map((image, index) => (
                    <figure className="vertical-gallery-item" key={image.src}>
                      <img src={image.src} alt={image.alt} />
                      <figcaption>{String(index + 1).padStart(2, "0")}</figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            </div>
          </section>
          </> : null}

          {shown("exterior") ? <>
          <section className="exterior-reveal" id="exterior" aria-label={t(locale, "sxs.exteriorSection")}>
            <div className="exterior-reveal-shell">
              <img
                className="exterior-reveal-image"
                 src={media("exterior", "media", "/assets/hero/seven-x-seven-facade-evening.webp")}
                alt={t(locale, "sxs.facadeAtEveningAlt")}
              />
              <div className="exterior-reveal-overlay" aria-hidden="true" />
              <div className="exterior-content">
                 <h2>{text("exterior", "headline", "Discreetly different.")}</h2>
                 <p>{text("exterior", "body", "Behind its composed allure, seven x seven residences Meydan Horizon extends everyday life beyond the home, revealing a connected sequence of wellness, social and outdoor spaces for every side of you.")}</p>
                 {exteriorCta ? <SectionCta className="everly-cta" label={exteriorCtaLabel} target={exteriorCta} locale={locale} open={openSection} /> : null}
              </div>
              <div className="exterior-down-cue" aria-hidden="true">
                <span>{exteriorNote}</span>
                <i />
              </div>
            </div>
          </section>
          </> : null}

          {shown("amenities") ? <>
          <section className="amenities-reveal" id="amenities" aria-label={t(locale, "sxs.amenitiesSection")}>
            <div className="amenities-reveal-shell">
              <div className="amenity-visuals">
                {amenitySceneData.map((scene, index) => (
                  <figure className="amenity-visual" key={scene.src} style={{ "--amenity-layer": index } as CSSProperties}>
                    <img src={scene.src} alt={scene.alt} />
                    <figcaption>{scene.caption || scene.label}</figcaption>
                  </figure>
                ))}
              </div>
              <div className="amenities-panel">
                <div className="amenities-panel-heading">
                   <p>{amenitiesEyebrow}</p>
                   <h2>{text("amenities", "headline", "amenities")}</h2>
                </div>
                <div className="amenity-grid">
                  {amenitySceneData.map((amenity, index) => {
                    const AmenityIcon = AMENITY_ICONS[amenity.icon];

                    return (
                      <div
                        className="amenity-grid-item"
                        data-active={index === 0 ? "true" : "false"}
                        data-scene={index}
                        key={`${amenity.label}-${index}`}
                      >
                        <AmenityIcon aria-hidden="true" />
                         <p>{amenity.label}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="amenities-progress" aria-hidden="true">
                  <span />
                </div>
              </div>
            </div>
          </section>
          </> : null}

          {shown("community") ? <>
          <section className="community-reveal" id="community" aria-label={t(locale, "sxs.communitySection")}>
            <div className="community-reveal-shell">
              <div className="community-copy">
                 <h2>{text("community", "headline", "mohammed bin rashid city")}</h2>
                 <p className="community-description">{text("community", "body", "MBR City brings together residential calm, new infrastructure, open landscapes and fast access to Dubai's central destinations.")}</p>
                 <InterestCta className="everly-cta register-interest-trigger" label={communityCtaLabel} target={communityCtaTarget} locale={locale} open={openSection} openForm={() => setInterestModalOpen(true)} />
              </div>
              <div className="community-carousel" aria-label={t(locale, "sxs.communityGallery")} ref={communityCarouselRef}>
                {communitySceneData.map((slide, index) => (
                  <img
                    className={index === activeCommunitySlide ? "is-active" : ""}
                    src={slide.src}
                    alt={slide.alt}
                    key={slide.src}
                  />
                ))}
                <div className="community-carousel-controls">
                  <button
                    className="community-arrow community-prev"
                    type="button"
                    aria-label={t(locale, "sxs.previousCommunityImage")}
                    onClick={() => selectCommunitySlide(activeCommunitySlide - 1)}
                  >
                    <span aria-hidden="true">&#8592;</span>
                  </button>
                  <div className="community-dots" aria-label={t(locale, "sxs.communityGalleryPosition")}>
                    {communitySceneData.map((slide, index) => (
                      <button
                        className={index === activeCommunitySlide ? "is-active" : ""}
                        type="button"
                        aria-label={t(locale, "sxs.showCommunityImage", { index: index + 1 })}
                        aria-pressed={index === activeCommunitySlide}
                        onClick={() => selectCommunitySlide(index)}
                        key={slide.src}
                      />
                    ))}
                  </div>
                  <button
                    className="community-arrow community-next"
                    type="button"
                    aria-label={t(locale, "sxs.nextCommunityImage")}
                    onClick={() => selectCommunitySlide(activeCommunitySlide + 1)}
                  >
                    <span aria-hidden="true">&#8594;</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
          </> : null}

          {shown("location") ? <>
          <section className="distance-reveal" id="location" aria-label={t(locale, "sxs.drivingDistances")}>
            <div className="distance-reveal-shell">
              {/* The map on a computer (23 Dec 2026): the "Desktop map" box's picture on the part of the screen
                  the text leaves free, with the residence's marker at the centre of the picture, as on a phone. */}
              <div className="distance-map">
                <img src={desktopMapImage} alt={t(locale, "sxs.mapAlt")} />
                <div className="distance-map-marker"><span><img src={markBlack} alt="" /></span><strong>seven x seven residences</strong></div>
              </div>
              <div className="distance-intro-copy">
                 <h2 ref={distanceHeadingRef} aria-label={distanceHeadingCopy}>
                   {Array.from(distanceHeadingCopy).map((character, index) => (
                    <span className="distance-character" data-state="hidden" aria-hidden="true" key={`${character}-${index}`}>
                      {character}
                    </span>
                  ))}
                </h2>
                 <p className="distance-description" ref={distanceDescriptionRef} aria-label={distanceDescriptionCopy}>
                   {Array.from(distanceDescriptionCopy).map((character, index) => (
                    <span className="distance-character" data-state="hidden" aria-hidden="true" key={`${character}-${index}`}>
                      {character}
                    </span>
                  ))}
                </p>
              </div>

            </div>
          </section>
          </> : null}

          {shown("floor-plans") ? <>
          <section className="floor-plan-reveal floor-plan-section" id="floor-plans" aria-label={t(locale, "sxs.residenceFloorPlans")}>
            <div className="floor-plan-reveal-shell">
              <div className="floor-plan-panel">
                <p>{text("floorplans", "headline", "floor plans")}</p>
                <h2>{floorPlan?.title}</h2>

                <div className="floor-plan-tabs" role="tablist" aria-label={t(locale, "sxs.selectFloorPlan")}>
                  {floorPlanTabsList.map((key) => (
                    <button
                      className={key === currentFloorPlan ? "is-active" : ""}
                      type="button"
                      role="tab"
                      aria-selected={key === currentFloorPlan}
                      onClick={() => { setActiveFloorPlan(key); setActiveFloorType(0); }}
                      key={key}
                    >
                      {floorPlanTabs[key]}
                    </button>
                  ))}
                </div>

                {activeTabLayouts.length > 1 ? (
                  <div className="floor-plan-tabs floor-plan-types" role="tablist" aria-label={t(locale, "sxs.selectLayout")}>
                    {activeTabLayouts.map((layout, index) => (
                      <button
                        className={index === Math.min(activeFloorType, activeTabLayouts.length - 1) ? "is-active" : ""}
                        type="button"
                        role="tab"
                        aria-selected={index === activeFloorType}
                        onClick={() => setActiveFloorType(index)}
                        key={`${layout.title}-${index}`}
                      >
                        {String(layout.title || t(locale, "sxs.layoutType", { index: index + 1 }))}
                      </button>
                    ))}
                  </div>
                ) : null}

                {/* The areas are always drawn, each with what the editor left in its box (22 Dec 2026): a cleared box is an empty figure, as the penthouse's always was, and nothing more is taken off the page. */}
                <div className="floor-plan-areas">
                  <div className="floor-plan-area-head">
                    <span>{t(locale, "sxs.unit")}</span>
                    <span>{t(locale, "sxs.totalArea")}</span>
                  </div>
                  <div className="floor-plan-area-row">
                    <strong>{floorPlan?.unit}</strong>
                    <span>{floorPlan?.totalSqft}</span>
                    <span>{floorPlan?.totalSqm}</span>
                  </div>
                  <div className="floor-plan-area-row">
                    <strong>{t(locale, "sxs.suiteArea")}</strong>
                    <span>{floorPlan?.suiteSqft}</span>
                    <span>{floorPlan?.suiteSqm}</span>
                  </div>
                  <div className="floor-plan-area-row">
                    <strong>{t(locale, "sxs.balconyArea")}</strong>
                    <span>{floorPlan?.balconySqft}</span>
                    <span>{floorPlan?.balconySqm}</span>
                  </div>
                </div>

                {/* The legend is drawn, with its heading, only under a plan that has a legend row (the user's word of 23 Dec 2026): with none, there is no heading. */}
                {floorPlanHasLegend(floorPlan) ? (
                  <div className="floor-plan-legend-wrap">
                    <h3>{t(locale, "sxs.legend")}</h3>
                    <div className="floor-plan-legend">
                      {(floorPlan?.legend ?? []).map(([number, name, size], index) => (
                        <div className="floor-plan-legend-row" key={`${currentFloorPlan}-${index}-${number}`}>
                          <span className="legend-number">{number}</span>
                          <span className="legend-name">{name}</span>
                          <span className="legend-size">{size}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="floor-plan-stage">
                <img src={floorPlan?.image} alt={floorPlan?.alt} />
              </div>
            </div>
          </section>
          </> : null}

          {shown("payment-plan") ? <>
          <section className="payment-reveal" id="payment-plan" aria-label={t(locale, "sxs.paymentSection")}>
            <div className="payment-reveal-shell">
              <aside className="payment-intro">
                 <h2>{text("payment", "headline", "a considered path to ownership")}</h2>
                 <span>{text("payment", "body", "A structured payment plan from reservation through handover, aligned with construction progress.")}</span>
                 <InterestCta className="everly-cta register-interest-trigger" label={paymentCtaLabel} target={paymentCtaTarget} locale={locale} open={openSection} openForm={() => setInterestModalOpen(true)} />
              </aside>

              <div className="payment-timeline">
                <div className="payment-total" aria-live="polite">
                  <strong ref={paymentStatusPercentRef}>20%</strong>
                  <div>
                    <h3 ref={paymentStatusTitleRef}>{sxsWord(locale, "day 1")}</h3>
                    <p ref={paymentStatusDetailRef}>{sxsWord(locale, "At the time of booking")}</p>
                  </div>
                </div>

                <div className="payment-progress" aria-label={t(locale, "sxs.cumulativePaid")}>
                  <div className="payment-progress-track">
                    {livePaymentMilestones.map((milestone, index) => (
                      <span style={{ flexGrow: milestone.percent }} key={`${milestone.title}-${index}`} />
                    ))}
                    <i />
                    <span className="payment-progress-mark" />
                  </div>
                  <div className="payment-progress-labels">
                    <span>0%</span>
                    <strong>{t(locale, "sxs.paidToDateLabel")}</strong>
                    <span>100%</span>
                  </div>
                </div>

                <div className="payment-phase">
                  <div className="payment-phase-heading">
                    <CalendarDays aria-hidden="true" />
                    <span>{t(locale, "sxs.reservationCalendarLabel")}</span>
                  </div>
                  <div className="payment-milestone-row">
                    {livePaymentMilestones.map((milestone, index) => ({ milestone, index })).filter((entry) => entry.milestone.phase === "calendar").map(({ milestone, index }) => (
                      <button
                        className={`payment-milestone${selectedPaymentMilestone === index ? " is-selected" : ""}`}
                        data-active="false"
                        type="button"
                        aria-pressed={selectedPaymentMilestone === index}
                        onClick={() => selectPaymentMilestone(index)}
                        key={milestone.title}
                      >
                        <i />
                        <strong>{milestone.percent}%</strong>
                        <span>{milestone.title}</span>
                        <small>{milestone.detail}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="payment-phase">
                  <div className="payment-phase-heading">
                    <Building2 aria-hidden="true" />
                    <span>{t(locale, "sxs.buildingProgressLabel")}</span>
                  </div>
                  <div className="payment-milestone-row">
                    {livePaymentMilestones.map((milestone, index) => ({ milestone, index })).filter((entry) => entry.milestone.phase !== "calendar").map(({ milestone, index }) => {
                      const Icon = milestone.phase === "handover" ? KeyRound : Building2;
                      return (
                        <button
                          className={`payment-milestone${selectedPaymentMilestone === index ? " is-selected" : ""}`}
                          data-active="false"
                          type="button"
                          aria-pressed={selectedPaymentMilestone === index}
                          onClick={() => selectPaymentMilestone(index)}
                          key={milestone.title}
                        >
                          <i />
                          <Icon aria-hidden="true" />
                          <strong>{milestone.percent}%</strong>
                          <span>{milestone.title}</span>
                          <small>{milestone.detail}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>
          </> : null}

          {shown("contact") ? <>
          <footer className="footer-reveal footer-section" id="contact">
            <div className="footer-reveal-shell">
              <img
                className="footer-background"
                src={media("footer", "background", media("exterior", "media", "/assets/hero/seven-x-seven-facade-evening.webp"))}
                alt={text("footer", "alt", t(locale, "sxs.illuminatedAtDuskAlt"))}
              />
              <div className="footer-shade" aria-hidden="true" />

              <div className="footer-grid">
                <form className="footer-lead-form" onSubmit={(event) => submitLead(event, "Footer form")}>
                   <p className="footer-form-kicker">{text("register", "headline", "make it yours")}</p>
                   <p>{text("register", "body", "Explore availability, floor plans and purchase details with our team.")}</p>
                   <input type="text" name="FullName" placeholder={t(locale, "sxs.fullName")} aria-label={t(locale, "sxs.fullName")} required />
                   <input className="form-honeypot" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                  <div className="footer-phone-field">
                    <button type="button" aria-label={t(locale, "sxs.changeCountryCode")}>{t(locale, "sxs.uae")}</button>
                    <input type="tel" name="PhoneNumber" placeholder="+971 123456789" aria-label={t(locale, "sxs.phoneNumber")} required />
                  </div>
                  <input type="email" name="Email" placeholder={t(locale, "sxs.emailAddress")} aria-label={t(locale, "sxs.emailAddress")} required />
                  <select name="TypeOfLead" aria-label={t(locale, "sxs.interestedIn")}>
                     {interestOptions.map((option) => <option key={option}>{option}</option>)}
                  </select>
                   <button className="footer-submit everly-cta" type="submit" disabled={leadSubmission.source === "Footer form" && leadSubmission.state === "submitting"}>{leadSubmission.source === "Footer form" && leadSubmission.state === "submitting" ? t(locale, "sxs.sending") : submitCta}</button>
                  {leadSubmission.source === "Footer form" && leadSubmission.state === "success" ? <p className="footer-legal-copy" role="status">{formMessage(locale, "Thank you. Your enquiry has been received.", "form.success")}</p> : null}
                  {leadSubmission.source === "Footer form" && leadSubmission.state === "error" ? <p className="footer-legal-copy" role="alert">{formMessage(locale, "We could not submit your enquiry. Please try again.", "form.error")}</p> : null}
                  <p className="footer-legal-copy">
                     {consentCopy} <a href={localeHref("/privacy-policy", locale)}>{t(locale, "sxs.privacyPolicy")}</a>.
                  </p>
                </form>

                <div className="footer-brand">
                  <img src={logoWhite} alt="seven x seven" />
                   <p>{text("footer", "body", "seven x seven sees luxury as the freedom to live your way.")}</p>
                   <p className="footer-copyright">{text("footer", "copyright", "Copyright 2026 Kasumigaseki Properties Development")}</p>
                   {switcherLocales.length ? <LanguageSwitcher locale={locale} published={switcherLocales} variant="footer" /> : null}
                </div>
              </div>
            </div>
          </footer>
          </> : null}
        </div>
      </div>
    </main>
  );
}

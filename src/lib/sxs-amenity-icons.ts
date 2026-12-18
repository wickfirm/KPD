// ── The icons of the landing page's amenities ────────────────────────────────
// One amenity of the seven x seven landing page is one entry of a list in the
// CMS (seven x seven → Amenities): its picture, its name, an optional caption
// and its icon. Until 18 Dec 2026 the grid under the heading was a fixed list
// of fifteen with an icon each, so an amenity the client added (a sixteenth)
// never reached the grid, and moving one up or down left its icon in place.
// The icon is now saved with the amenity, chosen from these.
//
// An amenity saved before this has no icon. It is given the icon of its
// designed name where it has one, otherwise the icon of its place in the list
// (what the page showed until now), so the live page keeps every icon it had.

import {
  FaBasketball,
  FaBath,
  FaBed,
  FaBellConcierge,
  FaBicycle,
  FaBolt,
  FaBuilding,
  FaCar,
  FaCat,
  FaChess,
  FaChildren,
  FaCity,
  FaCouch,
  FaDog,
  FaDroplet,
  FaDumbbell,
  FaElevator,
  FaFilm,
  FaFireBurner,
  FaFireFlameCurved,
  FaFutbol,
  FaHouseChimney,
  FaHotTubPerson,
  FaKitchenSet,
  FaLeaf,
  FaMartiniGlass,
  FaMountainSun,
  FaMugHot,
  FaPersonPraying,
  FaPersonRunning,
  FaPersonSwimming,
  FaPersonWalking,
  FaShieldHalved,
  FaShop,
  FaShower,
  FaSpa,
  FaSun,
  FaTableTennisPaddleBall,
  FaTree,
  FaUmbrellaBeach,
  FaUtensils,
  FaWaterLadder,
  FaWifi,
} from "react-icons/fa6";
import type { IconType } from "react-icons";

/// The icons an editor can give an amenity, by the name stored in the CMS.
export const AMENITY_ICONS = {
  couch: FaCouch,
  building: FaBuilding,
  elevator: FaElevator,
  shower: FaShower,
  swimming: FaPersonSwimming,
  spa: FaSpa,
  dumbbell: FaDumbbell,
  yoga: FaPersonPraying,
  droplet: FaDroplet,
  "pool-ladder": FaWaterLadder,
  "umbrella-beach": FaUmbrellaBeach,
  children: FaChildren,
  running: FaPersonRunning,
  tree: FaTree,
  fire: FaFireFlameCurved,
  "hot-tub": FaHotTubPerson,
  dog: FaDog,
  cat: FaCat,
  bicycle: FaBicycle,
  car: FaCar,
  bell: FaBellConcierge,
  shop: FaShop,
  coffee: FaMugHot,
  sun: FaSun,
  wifi: FaWifi,
  bolt: FaBolt,
  leaf: FaLeaf,
  city: FaCity,
  bar: FaMartiniGlass,
  dining: FaUtensils,
  cinema: FaFilm,
  games: FaChess,
  football: FaFutbol,
  basketball: FaBasketball,
  walking: FaPersonWalking,
  security: FaShieldHalved,
  kitchen: FaKitchenSet,
  bedroom: FaBed,
  bathroom: FaBath,
  view: FaMountainSun,
  racquet: FaTableTennisPaddleBall,
  barbecue: FaFireBurner,
  homes: FaHouseChimney,
} as const satisfies Record<string, IconType>;

export type AmenityIconName = keyof typeof AMENITY_ICONS;

/// The icon of each of the designed fifteen, in the order the page showed them.
const DESIGNED: readonly AmenityIconName[] = ["couch", "building", "elevator", "shower", "swimming", "spa", "dumbbell", "yoga", "droplet", "pool-ladder", "umbrella-beach", "children", "running", "tree", "fire"];

/// The icon of the amenities whose wording the page knows, by that wording: a
/// designed one keeps its icon wherever it stands in the list. The last is the
/// amenity the client added on 11 Dec 2026.
const BY_NAME: Readonly<Record<string, AmenityIconName>> = {
  "Residents lounge": "couch",
  "Residential lobby": "building",
  "Private lift lobby": "elevator",
  "Spa changing suites": "shower",
  "Vitality pool": "swimming",
  "Relaxation lounge": "spa",
  "Fitness studio": "dumbbell",
  "Yoga studio": "yoga",
  "Water garden": "droplet",
  "Skyline infinity pool": "pool-ladder",
  "Family pool terrace": "umbrella-beach",
  "Children's play garden": "children",
  "Outdoor fitness terrace": "running",
  "Shaded social terrace": "tree",
  "Firepit lounge": "fire",
  "Pool View deck": "sun",
};

/// An amenity's icon: the one saved with it; else the one its name is designed
/// with; else the one of its place in the list; else a leaf.
export function amenityIcon(saved: unknown, name: string, index: number): AmenityIconName {
  if (typeof saved === "string" && Object.hasOwn(AMENITY_ICONS, saved)) return saved as AmenityIconName;
  return BY_NAME[name.trim()] ?? DESIGNED[index % DESIGNED.length] ?? "leaf";
}

/// What each icon is called in the editor's menu.
export const AMENITY_ICON_LABELS: Readonly<Record<AmenityIconName, string>> = {
  couch: "Sofa (lounge)",
  building: "Building",
  elevator: "Lift",
  shower: "Shower (changing suite)",
  swimming: "Swimmer",
  spa: "Spa",
  dumbbell: "Dumbbell (fitness)",
  yoga: "Yoga",
  droplet: "Water drop",
  "pool-ladder": "Pool ladder",
  "umbrella-beach": "Beach umbrella",
  children: "Children",
  running: "Runner",
  tree: "Tree",
  fire: "Flame (fire pit)",
  "hot-tub": "Hot tub",
  dog: "Dog",
  cat: "Cat",
  bicycle: "Bicycle",
  car: "Car",
  bell: "Reception bell",
  shop: "Shop",
  coffee: "Coffee",
  sun: "Sun",
  wifi: "Wi-Fi",
  bolt: "Power",
  leaf: "Leaf",
  city: "City skyline",
  bar: "Cocktail bar",
  dining: "Dining",
  cinema: "Cinema",
  games: "Games",
  football: "Football",
  basketball: "Basketball",
  walking: "Walking",
  security: "Security (shield)",
  kitchen: "Kitchen",
  bedroom: "Bed",
  bathroom: "Bath",
  view: "View",
  racquet: "Racquet sport",
  barbecue: "Barbecue",
  homes: "Houses",
};

/// The names in the editor's order: the designed fifteen first, then the rest.
export const AMENITY_ICON_NAMES: readonly AmenityIconName[] = [
  ...DESIGNED,
  ...(Object.keys(AMENITY_ICONS) as AmenityIconName[]).filter((name) => !DESIGNED.includes(name)),
];

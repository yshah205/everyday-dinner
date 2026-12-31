import type { Macros } from "./nutrition";
// Types shared by the Worker (API) and the web page.

export type Mood = "light" | "quick" | "filling" | "spicy";
export const MOODS: Mood[] = ["light", "quick", "filling", "spicy"];

export type Diet = "none" | "vegetarian" | "eggetarian" | "vegan" | "pescatarian";
export const DIETS: Diet[] = ["none", "vegetarian", "eggetarian", "vegan", "pescatarian"];

/** What a dish contains, used for diets and "avoid" rules. */
export type Contains = "beef" | "pork" | "poultry" | "lamb" | "fish" | "shellfish" | "egg" | "dairy";
export const CONTAINS: Contains[] = ["beef", "pork", "poultry", "lamb", "fish", "shellfish", "egg", "dairy"];

export type Allergen =
  | "peanut"
  | "tree-nut"
  | "dairy"
  | "gluten"
  | "egg"
  | "soy"
  | "shellfish"
  | "fish"
  | "sesame";
export const ALLERGENS: Allergen[] = [
  "peanut",
  "tree-nut",
  "dairy",
  "gluten",
  "egg",
  "soy",
  "shellfish",
  "fish",
  "sesame",
];

export interface Ingredient {
  name: string;
  qty?: number;
  unit?: string;
  allergens?: Allergen[];
}

export interface Recipe {
  id: string;
  name: string;
  cuisine: string;
  /** The dish's main ingredient, used to keep options varied ("chickpeas", "chicken"). */
  mainIngredient: string;
  prepMin: number;
  cookMin: number;
  totalMin: number;
  difficulty: "easy" | "medium" | "hard";
  servings: number;
  tags: Mood[];
  contains: Contains[];
  ingredients: Ingredient[];
  steps: string[];
  /** A small picture for the dish, such as "🍲". */
  emoji?: string;
  advancePrep?: string;
  sourceUrl?: string;
}

export interface Member {
  id: string;
  name: string;
  isCook: boolean;
  diet: Diet;
  allergies: Allergen[];
  avoid: Contains[];
  dislikes: string[];
}

export interface Settings {
  timezone: string;
  /** A dish cooked within this many days is not suggested again. */
  noRepeatDays: number;
  /** On weeknights (Mon–Thu), dishes longer than this rank lower. */
  weeknightMaxMin: number;
  /** "14:00": with the schedule on, dinner is decided at this time if nobody has yet. */
  decideTime?: string;
  /** Which version of the starter dishes this family has (server only). */
  starterVersion?: string;
  /** The family PIN, salted and hashed. Server only: never sent to a phone. */
  pin?: { salt: string; hash: string };
}

export type PlanStatus = "open" | "locked" | "off";
export type RatingScore = "loved" | "fine" | "disliked";
export const RATING_SCORES: RatingScore[] = ["loved", "fine", "disliked"];

/** What the page shows, derived from the plan and the clock. */
export type Phase = "voting" | "locked" | "off";

export interface RecipeSummary {
  id: string;
  name: string;
  cuisine: string;
  totalMin: number;
  difficulty: Recipe["difficulty"];
  tags: Mood[];
  emoji: string;
  advancePrep?: string;
  /** Rough macros per serving, from the ingredient list. Null if it can't be worked out. */
  macros: Macros | null;
}

export interface OptionView {
  recipe: RecipeSummary;
  /** Member ids that voted for this option. */
  votes: string[];
  /** Member ids that swiped yes / no on this card. */
  yes: string[];
  no: string[];
  /** The last day the family had this dish (YYYY-MM-DD), or null if never. */
  lastHad: string | null;
}

/** A family photo of one day's dinner. */
export interface PhotoInfo {
  url: string;
  /** Who took it. */
  by: string;
}

export interface GroceryItemView {
  key: string;
  label: string;
  detail: string;
  checked: boolean;
}

export interface TodayView {
  date: string;
  phase: Phase;
  members: Pick<Member, "id" | "name" | "isCook">[];
  options: OptionView[];
  canAskOthers: boolean;
  /** Member ids that have swiped every card in today's deck. */
  swipedAll: string[];
  /** True when dinner was decided because everyone said yes to it. */
  matched: boolean;
  /** "14:00" when dinner will be decided automatically today; null if not. */
  decideAt: string | null;
  chosen: RecipeSummary | null;
  lockReason: string | null;
  offReason: string | null;
  grocery: GroceryItemView[];
  ratings: { memberId: string; score: RatingScore }[];
  /** The last few finished days, newest first. */
  history: HistoryDay[];
  /** Tonight's family photo, once someone takes one. */
  photo: PhotoInfo | null;
}

export interface HistoryDay {
  date: string;
  /** The dish eaten, or null on a night off. */
  dish: RecipeSummary | null;
  offReason: string | null;
  ratings: { memberId: string; score: RatingScore }[];
  photo: PhotoInfo | null;
}

/** One month of dinners for the diary page. */
export interface DiaryView {
  month: string;
  /** Today in the family's timezone (YYYY-MM-DD). */
  today: string;
  /** Days with a decided dinner or a night off, oldest first. Includes today once decided. */
  days: HistoryDay[];
  members: Pick<Member, "id" | "name">[];
}

/** Everything the home-screen widget shows. Links and photos are full web addresses. */
export interface WidgetView {
  date: string;
  phase: Phase;
  /** The family page; tapping the widget opens it. */
  url: string;
  /** "14:00" when dinner will be decided automatically today; null if not. */
  decideAt: string | null;
  groceriesUrl: string;
  /** How many people have finished swiping, out of how many. */
  swiped: number;
  family: number;
  /** First names of people who haven't finished swiping. */
  waiting: string[];
  /** The phone's own person, when the widget is set up with their name. */
  me: { name: string; done: boolean; cardsLeft: number } | null;
  /** While voting: tonight's cards in deck order (name, photo, yeses), for the large widget. */
  cards: { name: string; emoji: string; photo: string | null; yes: number }[];
  /** While voting: the dish with the most yeses so far. */
  leader: { name: string; yes: number; photo: string | null } | null;
  /** Once decided: tonight's dish. */
  dish: {
    name: string;
    emoji: string;
    totalMin: number;
    difficulty: string;
    macros: Macros | null;
    photo: string | null;
    recipeUrl: string;
    matched: boolean;
  } | null;
  offReason: string | null;
  /** Grocery items still to buy (labels). */
  missing: string[];
}

export interface ApiError {
  error: string;
}

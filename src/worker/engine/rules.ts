// The dinner rules: which dishes are allowed, how they rank, how options are picked
// and how a winner is chosen. Plain functions, no I/O, so they are easy to test.

import type { Allergen, Contains, Diet, Member, Mood, Recipe, RatingScore } from "../../shared/types";

const MEAT: Contains[] = ["beef", "pork", "poultry", "lamb"];

export const DIET_EXCLUDES: Record<Diet, Contains[]> = {
  none: [],
  pescatarian: [...MEAT],
  // Vegetarian includes eggs. Someone who doesn't eat eggs picks "egg" under "Doesn't eat".
  eggetarian: [...MEAT, "fish", "shellfish"],
  vegetarian: [...MEAT, "fish", "shellfish"],
  vegan: [...MEAT, "fish", "shellfish", "egg", "dairy"],
};

export function recipeAllergens(recipe: Recipe): Set<Allergen> {
  const all = new Set<Allergen>();
  for (const ing of recipe.ingredients) for (const a of ing.allergens ?? []) all.add(a);
  return all;
}

/** Hard rules: a dish that breaks any member's allergy, diet or "avoid" list is never allowed. */
export function isAllowed(recipe: Recipe, members: Member[]): boolean {
  const allergens = recipeAllergens(recipe);
  for (const m of members) {
    if (m.allergies.some((a) => allergens.has(a))) return false;
    const banned = new Set<Contains>([...DIET_EXCLUDES[m.diet], ...m.avoid]);
    if (recipe.contains.some((c) => banned.has(c))) return false;
  }
  return true;
}

export interface RankContext {
  date: string;
  weeknight: boolean;
  weeknightMaxMin: number;
  members: Member[];
  /** Cooked within the no-repeat window: excluded. */
  recentIds: Set<string>;
  /** "Never suggest" dishes: excluded. */
  neverIds: Set<string>;
  /** Every dish the family has cooked before (for the "new dish" bonus). */
  cookedIds: Set<string>;
  /** Ratings per recipe, across all past dinners. */
  ratings: Map<string, RatingScore[]>;
  /** Ingredient names marked "have" in the pantry. */
  pantryHave: Set<string>;
}

const RATING_POINTS: Record<RatingScore, number> = { loved: 2, fine: 0.5, disliked: -2 };

export function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

/** Deterministic 0..1 value per (date, recipe), so every phone sees the same options. */
export function dailyJitter(date: string, recipeId: string): number {
  let h = 2166136261;
  for (const ch of `${date}|${recipeId}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function scoreRecipe(recipe: Recipe, ctx: RankContext): number {
  let score = 0;
  const ingredientNames = recipe.ingredients.map((i) => normalizeName(i.name));
  // Soft dislikes: each member who dislikes an ingredient lowers the score.
  for (const m of ctx.members) {
    const dislikes = m.dislikes.map(normalizeName);
    if (dislikes.some((d) => ingredientNames.includes(d) || normalizeName(recipe.mainIngredient) === d)) {
      score -= 3;
    }
  }
  // Past ratings: average points, weighted.
  const rs = ctx.ratings.get(recipe.id);
  if (rs && rs.length > 0) {
    score += (rs.reduce((sum, r) => sum + RATING_POINTS[r], 0) / rs.length) * 1.5;
  }
  // Fresh ideas: a dish never cooked gets a small boost.
  if (!ctx.cookedIds.has(recipe.id)) score += 1;
  // Weeknight time budget.
  if (ctx.weeknight && recipe.totalMin > ctx.weeknightMaxMin) score -= 4;
  // Uses what's already at home.
  const have = ingredientNames.filter((n) => ctx.pantryHave.has(n)).length;
  score += Math.min(have * 0.3, 1.5);
  // Tie-breaker that changes daily but is the same on every phone.
  score += dailyJitter(ctx.date, recipe.id);
  return score;
}

/** Allowed, not recent, not "never" — sorted best first. Ties break by id for stability. */
export function rankRecipes(recipes: Recipe[], ctx: RankContext): Recipe[] {
  return recipes
    .filter((r) => isAllowed(r, ctx.members) && !ctx.recentIds.has(r.id) && !ctx.neverIds.has(r.id))
    .map((r) => ({ r, s: scoreRecipe(r, ctx) }))
    .sort((a, b) => b.s - a.s || a.r.id.localeCompare(b.r.id))
    .map((x) => x.r);
}

export interface PickOptions {
  count: number;
  excludeIds?: Set<string>;
  /** Main ingredients of rejected options: avoided when possible. */
  avoidMains?: Set<string>;
  mood?: Mood;
}

/**
 * Picks up to `count` dishes from a ranked list, preferring variety:
 * 1) different cuisines and main ingredients, avoiding rejected mains;
 * 2) any dish not matching a rejected main; 3) anything left.
 */
export function pickOptions(ranked: Recipe[], opts: PickOptions): Recipe[] {
  const exclude = opts.excludeIds ?? new Set<string>();
  const avoid = new Set([...(opts.avoidMains ?? [])].map(normalizeName));
  const pool = ranked.filter((r) => !exclude.has(r.id) && (!opts.mood || r.tags.includes(opts.mood)));
  const picked: Recipe[] = [];
  const cuisines = new Set<string>();
  const mains = new Set<string>();
  const take = (r: Recipe) => {
    picked.push(r);
    cuisines.add(r.cuisine);
    mains.add(normalizeName(r.mainIngredient));
  };
  const passes: ((r: Recipe) => boolean)[] = [
    (r) => !avoid.has(normalizeName(r.mainIngredient)) && !cuisines.has(r.cuisine) && !mains.has(normalizeName(r.mainIngredient)),
    (r) => !avoid.has(normalizeName(r.mainIngredient)),
    () => true,
  ];
  for (const ok of passes) {
    for (const r of pool) {
      if (picked.length >= opts.count) return picked;
      if (!picked.includes(r) && ok(r)) take(r);
    }
  }
  return picked;
}

export interface Vote {
  memberId: string;
  recipeId: string;
}

export interface Resolution {
  recipeId: string;
  reason: string;
}

/**
 * Chooses tonight's dinner from the day's options (in rank order).
 * Most votes wins; a tie goes to the cook's vote; otherwise the higher-ranked dish.
 * With no votes, the top-ranked option wins. Returns null when there are no options.
 */
export function resolveDinner(optionIds: string[], votes: Vote[], cookIds: Set<string>): Resolution | null {
  if (optionIds.length === 0) return null;
  const valid = votes.filter((v) => optionIds.includes(v.recipeId));
  if (valid.length === 0) return { recipeId: optionIds[0], reason: "No votes, so the top suggestion was picked" };
  const tally = new Map<string, number>();
  for (const v of valid) tally.set(v.recipeId, (tally.get(v.recipeId) ?? 0) + 1);
  const max = Math.max(...tally.values());
  const tied = optionIds.filter((id) => tally.get(id) === max);
  if (tied.length === 1) return { recipeId: tied[0], reason: `Most votes (${max})` };
  const cookPicks = tied.filter((id) => valid.some((v) => v.recipeId === id && cookIds.has(v.memberId)));
  if (cookPicks.length === 1) return { recipeId: cookPicks[0], reason: "Tie broken by the cook's vote" };
  return { recipeId: tied[0], reason: "Tie broken by the higher-ranked suggestion" };
}

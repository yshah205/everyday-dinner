// The app's behavior: turns the clock + stored data into today's plan, and handles every action.

import {
  MOODS,
  RATING_SCORES,
  type DiaryView,
  type HistoryDay,
  type Member,
  type PhotoInfo,
  type Mood,
  type RatingScore,
  type Recipe,
  type RecipeSummary,
  type TodayView,
  type WidgetView,
} from "../shared/types";
import type { Household, Plan, Repo } from "./db/repo";
import { DISH_EMOJI, NEEDS_OVERNIGHT } from "./seed-data";
import { buildGroceryList, type PantryStatus } from "./engine/grocery";
import { DISH_PHOTOS } from "../shared/dish-photos";
import { macrosFor } from "../shared/nutrition";
import { isAllowed, normalizeName, pickOptions, rankRecipes, resolveDinner, type RankContext } from "./engine/rules";
import { addDays, isWeeknight, localNow, toMinutes, type LocalNow } from "./engine/time";

export class HttpError extends Error {
  constructor(
    public status: 400 | 401 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

export function summarize(r: Recipe): RecipeSummary {
  return {
    id: r.id,
    name: r.name,
    cuisine: r.cuisine,
    totalMin: r.totalMin,
    difficulty: r.difficulty,
    tags: r.tags,
    emoji: r.emoji ?? DISH_EMOJI[r.id] ?? "🍽️",
    advancePrep: r.advancePrep,
    macros: macrosFor(r),
  };
}

interface Loaded {
  members: Member[];
  recipes: Map<string, Recipe>;
  neverIds: Set<string>;
}

export class DinnerService {
  private local: LocalNow;

  constructor(
    private repo: Repo,
    private h: Household,
    private now: Date,
    /** The daily schedule (auto-decide). On in the family's copy, off while developing. */
    private schedule = false,
  ) {
    this.local = localNow(now, h.settings.timezone);
  }

  /** When today's dinner gets decided automatically, or null with the schedule off. */
  private get decideAt(): string | null {
    return this.schedule ? (this.h.settings.decideTime ?? "14:00") : null;
  }

  private async load(): Promise<Loaded> {
    const [members, stored] = await Promise.all([this.repo.members(this.h.id), this.repo.recipes(this.h.id)]);
    return {
      members,
      recipes: new Map(stored.map((s) => [s.recipe.id, s.recipe])),
      neverIds: new Set(stored.filter((s) => s.never).map((s) => s.recipe.id)),
    };
  }

  private async rankContext(data: Loaded): Promise<RankContext> {
    const { date, weekday } = this.local;
    const since = addDays(date, -this.h.settings.noRepeatDays);
    const [cooked, ratings, pantry] = await Promise.all([
      this.repo.cookedSince(this.h.id, "0000-00-00"),
      this.repo.ratingsByRecipe(this.h.id),
      this.repo.pantry(this.h.id),
    ]);
    return {
      date,
      weeknight: isWeeknight(weekday),
      weeknightMaxMin: this.h.settings.weeknightMaxMin,
      members: data.members,
      recentIds: new Set(cooked.filter((c) => c.date >= since && c.date < date).map((c) => c.recipeId)),
      neverIds: data.neverIds,
      cookedIds: new Set(cooked.filter((c) => c.date < date).map((c) => c.recipeId)),
      ratings,
      pantryHave: new Set([...pantry].filter(([, s]) => s === "have").map(([n]) => n)),
    };
  }

  /** Dishes in suggestion order, leaving out ones that need overnight prep (dinner is same-day). */
  private async ranked(data: Loaded): Promise<Recipe[]> {
    const doable = [...data.recipes.values()].filter((r) => !NEEDS_OVERNIGHT.has(r.id));
    return rankRecipes(doable, await this.rankContext(data));
  }

  /** Decides the day: a match if given, else the dish with the most yeses (swipes and votes together). */
  private async lockPlan(plan: Plan, data: Loaded, match?: string, auto?: string): Promise<Plan> {
    const [votes, likes] = await Promise.all([this.repo.votes(this.h.id, plan.date), this.repo.likes(this.h.id, plan.date)]);
    const seen = new Set(votes.map((v) => `${v.memberId}|${v.recipeId}`));
    const yeses = [...votes, ...likes.filter((l) => l.yes && !seen.has(`${l.memberId}|${l.recipeId}`))];
    const cookIds = new Set(data.members.filter((m) => m.isCook).map((m) => m.id));
    const resolved = match ? { recipeId: match, reason: MATCH_REASON } : resolveDinner(plan.optionIds, yeses, cookIds);
    const result = resolved && auto ? { ...resolved, reason: `Decided at ${clockText(auto)}: ${lower(resolved.reason)}` } : resolved;
    const locked: Plan = {
      ...plan,
      status: "locked",
      chosenId: result?.recipeId ?? null,
      lockReason: result?.reason ?? "No dishes fit everyone's diets and allergies",
    };
    await this.repo.savePlan(this.h.id, locked);
    const chosen = locked.chosenId ? data.recipes.get(locked.chosenId) : undefined;
    const pantry = await this.repo.pantry(this.h.id);
    await this.repo.replaceGrocery(this.h.id, plan.date, chosen ? buildGroceryList([chosen], pantry) : []);
    return locked;
  }

  private async newOptions(data: Loaded): Promise<string[]> {
    return pickOptions(await this.ranked(data), { count: DECK_SIZE }).map((r) => r.id);
  }

  /**
   * Brings today up to date: finishes any earlier day left open, and makes sure
   * today has options. No clock rules: dinner is decided when someone taps "Decide".
   */
  async ensureToday(data?: Loaded): Promise<{ plan: Plan | null; data: Loaded }> {
    data ??= await this.load();
    for (const old of await this.repo.openPlansBefore(this.h.id, this.local.date)) await this.lockPlan(old, data);
    let plan = await this.repo.plan(this.h.id, this.local.date);
    if (!plan) {
      plan = await this.repo.createPlanIfMissing(this.h.id, {
        date: this.local.date,
        status: "open",
        optionIds: await this.newOptions(data),
        otherRounds: 0,
        chosenId: null,
        lockReason: null,
        offReason: null,
      });
    }
    // The daily deadline: if nobody has decided by then, the dish with the most yeses wins.
    // Once someone taps "Change dinner" after that, it's theirs to decide (no second auto-decide).
    const at = this.decideAt;
    if (at && plan.status === "open" && plan.lockReason !== REOPENED && this.local.minutes >= toMinutes(at)) {
      plan = await this.lockPlan(plan, data, undefined, at);
    }
    return { plan, data };
  }

  async today(): Promise<TodayView> {
    const { plan, data } = await this.ensureToday();
    const date = this.local.date;
    const [votes, likes, grocery, ratings, history, cooked, photos] = await Promise.all([
      this.repo.votes(this.h.id, date),
      this.repo.likes(this.h.id, date),
      this.repo.grocery(this.h.id, date),
      this.repo.ratings(this.h.id, date),
      this.history(data, date),
      this.repo.cookedSince(this.h.id, "0000-00-00"),
      this.repo.photoMeta(this.h.id, date, date),
    ]);
    const lastHad = new Map<string, string>();
    for (const c of cooked) if (c.date < date && c.date > (lastHad.get(c.recipeId) ?? "")) lastHad.set(c.recipeId, c.date);
    const phase = plan?.status === "off" ? "off" : plan?.status === "locked" ? "locked" : "voting";
    const chosen = plan?.chosenId ? data.recipes.get(plan.chosenId) : undefined;
    return {
      date,
      phase,
      members: data.members.map((m) => ({ id: m.id, name: m.name, isCook: m.isCook })),
      options: (plan?.optionIds ?? [])
        .map((id) => data.recipes.get(id))
        .filter((r): r is Recipe => !!r)
        .map((r) => ({
          recipe: summarize(r),
          votes: votes.filter((v) => v.recipeId === r.id).map((v) => v.memberId),
          yes: likes.filter((l) => l.recipeId === r.id && l.yes).map((l) => l.memberId),
          no: likes.filter((l) => l.recipeId === r.id && !l.yes).map((l) => l.memberId),
          lastHad: lastHad.get(r.id) ?? null,
        })),
      swipedAll: data.members
        .filter((m) => (plan?.optionIds ?? []).length > 0 && plan!.optionIds.every((id) => likes.some((l) => l.memberId === m.id && l.recipeId === id)))
        .map((m) => m.id),
      matched: plan?.status === "locked" && plan.lockReason === MATCH_REASON,
      decideAt: plan?.status === "open" && plan.lockReason !== REOPENED ? this.decideAt : null,
      canAskOthers: plan?.status === "open" && plan.otherRounds < 2,
      chosen: chosen ? summarize(chosen) : null,
      lockReason: plan?.status === "locked" ? plan.lockReason : null,
      offReason: plan?.offReason ?? null,
      grocery,
      ratings,
      history,
      photo: this.photoInfo(date, photos.get(date)),
    };
  }

  /** What the family ate on the last 7 finished days. */
  private async history(data: Loaded, today: string): Promise<HistoryDay[]> {
    const plans = await this.repo.pastPlans(this.h.id, today, 7);
    return this.toDays(data, plans);
  }

  private async toDays(data: Loaded, plans: Plan[]): Promise<HistoryDay[]> {
    if (plans.length === 0) return [];
    const dates = plans.map((p) => p.date).sort();
    const [from, to] = [dates[0], dates[dates.length - 1]];
    const [ratings, photos] = await Promise.all([
      this.repo.ratingsBetween(this.h.id, from, to),
      this.repo.photoMeta(this.h.id, from, to),
    ]);
    return plans.map((p) => {
      const recipe = p.status === "locked" && p.chosenId ? data.recipes.get(p.chosenId) : undefined;
      return {
        date: p.date,
        dish: recipe ? summarize(recipe) : null,
        offReason: p.status === "off" ? (p.offReason ?? "Night off") : null,
        ratings: ratings.get(p.date) ?? [],
        photo: this.photoInfo(p.date, photos.get(p.date)),
      };
    });
  }

  private photoInfo(date: string, meta?: { memberId: string; version: number }): PhotoInfo | null {
    if (!meta) return null;
    return { url: `/api/h/${encodeURIComponent(this.h.token)}/photo/${date}?v=${meta.version}`, by: meta.memberId };
  }

  /** One month of dinners (YYYY-MM) for the diary page. */
  async diary(month: unknown): Promise<DiaryView> {
    const m = typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : this.local.date.slice(0, 7);
    const data = (await this.ensureToday()).data;
    const plans = await this.repo.plansBetween(this.h.id, `${m}-01`, `${m}-31`);
    return {
      month: m,
      today: this.local.date,
      days: await this.toDays(data, plans),
      members: data.members.map((x) => ({ id: x.id, name: x.name })),
    };
  }

  // ---- Family photos ----

  /** Only tonight's or last night's dinner can get a photo, and only once dinner was decided. */
  private async photoDay(date: unknown): Promise<{ date: string; data: Loaded }> {
    const { data } = await this.ensureToday();
    const yesterday = addDays(this.local.date, -1);
    if (typeof date !== "string" || (date !== this.local.date && date !== yesterday)) {
      throw new HttpError(400, "Photos are for tonight's or last night's dinner");
    }
    const plan = await this.repo.plan(this.h.id, date);
    if (!plan || plan.status !== "locked" || !plan.chosenId) throw new HttpError(409, "Decide dinner before adding a photo");
    return { date, data };
  }

  async addPhoto(memberId: unknown, date: unknown, mime: string, bytes: Uint8Array): Promise<void> {
    const { date: d, data } = await this.photoDay(date);
    const m = this.requireMember(data, memberId);
    if (bytes.length === 0) throw new HttpError(400, "The photo is empty");
    if (bytes.length > MAX_PHOTO_BYTES) throw new HttpError(400, "The photo is too big (400 KB at most)");
    const kind = imageKind(bytes);
    if (!kind || kind !== mime) throw new HttpError(400, "Photos must be JPEG, PNG or WebP");
    await this.repo.savePhoto(this.h.id, d, m.id, kind, bytes, this.now.getTime());
  }

  async removePhoto(memberId: unknown, date: unknown): Promise<void> {
    const { date: d, data } = await this.photoDay(date);
    this.requireMember(data, memberId);
    if (!(await this.repo.deletePhoto(this.h.id, d))) throw new HttpError(404, "There's no photo for that day");
  }

  async photo(date: string): Promise<{ mime: string; data: Uint8Array }> {
    const p = await this.repo.photo(this.h.id, date);
    if (!p) throw new HttpError(404, "No photo");
    return p;
  }

  private async openPlan(): Promise<{ plan: Plan; data: Loaded }> {
    const { plan, data } = await this.ensureToday();
    if (!plan) throw new HttpError(409, "Tonight has no options yet");
    if (plan.status === "off") throw new HttpError(409, "Tonight is marked as a night off");
    if (plan.status !== "open") throw new HttpError(409, "Dinner is already decided for today");
    return { plan, data };
  }

  private requireMember(data: Loaded, memberId: unknown): Member {
    const m = data.members.find((x) => x.id === memberId);
    if (!m) throw new HttpError(404, "Unknown family member");
    return m;
  }

  async vote(memberId: unknown, recipeId: unknown): Promise<void> {
    const { plan, data } = await this.openPlan();
    const m = this.requireMember(data, memberId);
    if (typeof recipeId !== "string" || !plan.optionIds.includes(recipeId)) {
      throw new HttpError(400, "That dish isn't one of today's options");
    }
    await this.repo.setVote(this.h.id, plan.date, { memberId: m.id, recipeId });
  }

  /**
   * A swipe on one card: yes, no, or null to take it back. When everyone has said yes
   * to the same dish, that's a match and dinner is decided on the spot.
   */
  async swipe(memberId: unknown, recipeId: unknown, yes: unknown): Promise<{ matched: boolean }> {
    const { plan, data } = await this.openPlan();
    const m = this.requireMember(data, memberId);
    if (typeof recipeId !== "string" || !plan.optionIds.includes(recipeId)) {
      throw new HttpError(400, "That dish isn't one of today's options");
    }
    if (yes !== true && yes !== false && yes !== null) throw new HttpError(400, "Swipe yes or no");
    await this.repo.setLike(this.h.id, plan.date, m.id, recipeId, yes);
    if (!yes) return { matched: false };
    const likes = await this.repo.likes(this.h.id, plan.date);
    const all = data.members.every((x) => likes.some((l) => l.memberId === x.id && l.recipeId === recipeId && l.yes));
    if (!all) return { matched: false };
    await this.lockPlan(plan, data, recipeId);
    return { matched: true };
  }

  /** "Show me others" (limited to 2 rounds) or a mood (any number of times). Adds up to 3 options. */
  async moreOptions(memberId: unknown, mood: unknown): Promise<void> {
    const { plan, data } = await this.openPlan();
    this.requireMember(data, memberId);
    if (mood !== undefined && mood !== null && !MOODS.includes(mood as Mood)) {
      throw new HttpError(400, "Unknown mood");
    }
    const m = (mood ?? undefined) as Mood | undefined;
    if (!m && plan.otherRounds >= 2) {
      throw new HttpError(409, "Try a mood or pick a dish instead");
    }
    const current = plan.optionIds.map((id) => data.recipes.get(id)).filter((r): r is Recipe => !!r);
    const picked = pickOptions(await this.ranked(data), {
      count: 3,
      excludeIds: new Set(plan.optionIds),
      avoidMains: m ? undefined : new Set(current.map((r) => r.mainIngredient)),
      mood: m,
    });
    if (picked.length === 0) throw new HttpError(409, m ? `No more ${m} dishes fit everyone` : "No more dishes fit everyone");
    await this.repo.savePlan(this.h.id, {
      ...plan,
      optionIds: [...plan.optionIds, ...picked.map((r) => r.id)],
      otherRounds: m ? plan.otherRounds : plan.otherRounds + 1,
    });
  }

  /** Propose a specific dish: adds it to the options and votes for it. */
  async propose(memberId: unknown, recipeId: unknown): Promise<void> {
    const { plan, data } = await this.openPlan();
    const member = this.requireMember(data, memberId);
    const recipe = typeof recipeId === "string" ? data.recipes.get(recipeId) : undefined;
    if (!recipe) throw new HttpError(404, "Unknown dish");
    if (data.neverIds.has(recipe.id)) throw new HttpError(400, "That dish is marked never suggest");
    if (!isAllowed(recipe, data.members)) throw new HttpError(400, "That dish doesn't fit someone's diet or allergies");
    if (!plan.optionIds.includes(recipe.id)) {
      await this.repo.savePlan(this.h.id, { ...plan, optionIds: [...plan.optionIds, recipe.id] });
    }
    await this.repo.setVote(this.h.id, plan.date, { memberId: member.id, recipeId: recipe.id });
    await this.repo.setLike(this.h.id, plan.date, member.id, recipe.id, true);
  }

  async setNightOff(memberId: unknown, off: unknown, reason: unknown): Promise<void> {
    const { plan, data } = await this.ensureToday();
    this.requireMember(data, memberId);
    if (typeof off !== "boolean") throw new HttpError(400, "Expected off: true or false");
    const date = this.local.date;
    if (off) {
      const offReason = typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 60) : "Night off";
      const base: Plan = plan ?? {
        date,
        status: "off",
        optionIds: [],
        otherRounds: 0,
        chosenId: null,
        lockReason: null,
        offReason,
      };
      const stored = plan ? base : await this.repo.createPlanIfMissing(this.h.id, base);
      await this.repo.savePlan(this.h.id, { ...stored, status: "off", chosenId: null, lockReason: null, offReason });
      await this.repo.replaceGrocery(this.h.id, date, []);
      return;
    }
    if (!plan || plan.status !== "off") throw new HttpError(409, "Tonight isn't marked as a night off");
    const reopened: Plan = {
      ...plan,
      status: "open",
      offReason: null,
      optionIds: plan.optionIds.length ? plan.optionIds : await this.newOptions(data),
    };
    await this.repo.savePlan(this.h.id, reopened);
  }

  /** "Decide now": picks dinner from the votes so far. */
  async decide(memberId: unknown): Promise<void> {
    const { plan, data } = await this.openPlan();
    this.requireMember(data, memberId);
    await this.lockPlan(plan, data);
  }

  /** "Change dinner": undoes the decision so the family can vote again. Votes are kept. */
  async undecide(memberId: unknown): Promise<void> {
    const { plan, data } = await this.ensureToday();
    this.requireMember(data, memberId);
    if (!plan || plan.status !== "locked") throw new HttpError(409, "Dinner isn't decided yet");
    await this.repo.savePlan(this.h.id, { ...plan, status: "open", chosenId: null, lockReason: REOPENED });
    await this.repo.replaceGrocery(this.h.id, plan.date, []);
  }

  /** Rate tonight's dinner, or last night's (the page asks about it the next day). */
  async rate(memberId: unknown, score: unknown, date?: unknown): Promise<void> {
    const { plan: todayPlan, data } = await this.ensureToday();
    const m = this.requireMember(data, memberId);
    const yesterday = addDays(this.local.date, -1);
    if (date !== undefined && date !== this.local.date && date !== yesterday) {
      throw new HttpError(400, "Only tonight's or last night's dinner can be rated");
    }
    const plan = date === yesterday ? await this.repo.plan(this.h.id, yesterday) : todayPlan;
    if (!plan || plan.status !== "locked" || !plan.chosenId) throw new HttpError(409, "There's no dinner to rate yet");
    if (!RATING_SCORES.includes(score as RatingScore)) throw new HttpError(400, "Rating must be loved, fine or disliked");
    await this.repo.setRating(this.h.id, plan.date, m.id, score as RatingScore);
  }

  /** Stop suggesting a dish (on = true), or start suggesting it again (on = false). */
  async never(recipeId: unknown, on = true): Promise<void> {
    if (typeof recipeId !== "string" || !(await this.repo.setNever(this.h.id, recipeId, on))) {
      throw new HttpError(404, "Unknown dish");
    }
    if (!on) return;
    const plan = await this.repo.plan(this.h.id, this.local.date);
    if (plan?.status === "open" && plan.optionIds.includes(recipeId)) {
      await this.repo.savePlan(this.h.id, { ...plan, optionIds: plan.optionIds.filter((id) => id !== recipeId) });
      await this.repo.deleteVotesFor(this.h.id, plan.date, recipeId);
    }
  }

  async checkGrocery(key: unknown, checked: unknown): Promise<void> {
    if (typeof key !== "string" || typeof checked !== "boolean") throw new HttpError(400, "Expected key and checked");
    if (!(await this.repo.setGroceryChecked(this.h.id, this.local.date, key, checked))) {
      throw new HttpError(404, "That item isn't on today's list");
    }
  }

  async setPantry(name: unknown, status: unknown): Promise<void> {
    if (typeof name !== "string" || !name.trim()) throw new HttpError(400, "Expected an item name");
    if (status !== null && !["staple", "have", "out"].includes(status as string)) {
      throw new HttpError(400, "Status must be staple, have, out or null");
    }
    await this.repo.setPantry(this.h.id, normalizeName(name), status as PantryStatus | null);
  }

  async recipes(): Promise<{ recipe: RecipeSummary; allowed: boolean; never: boolean }[]> {
    const data = await this.load();
    return [...data.recipes.values()]
      .map((r) => ({ recipe: summarize(r), allowed: isAllowed(r, data.members), never: data.neverIds.has(r.id) }))
      .sort((a, b) => a.recipe.name.localeCompare(b.recipe.name));
  }

  async recipe(id: string): Promise<Recipe & { never: boolean }> {
    const data = await this.load();
    const r = data.recipes.get(id);
    if (!r) throw new HttpError(404, "Unknown dish");
    return { ...r, never: data.neverIds.has(id) };
  }

  async members(): Promise<Member[]> {
    return this.repo.members(this.h.id);
  }

  async updateMember(m: Member): Promise<void> {
    if (!(await this.repo.updateMember(this.h.id, m))) throw new HttpError(404, "Unknown family member");
  }

  /**
   * The widget's view of today. `origin` makes links and photos full addresses (the widget
   * is not a web page). `member` is the phone's person, by name or id, for "your turn".
   */
  async widget(origin: string, member?: string): Promise<WidgetView> {
    const t = await this.today();
    const page = `${origin}/h/${encodeURIComponent(this.h.token)}`;
    const finished = new Set(t.swipedAll);
    const who = member?.trim().toLowerCase();
    const m = who ? t.members.find((x) => x.id === who || x.name.toLowerCase() === who) : undefined;
    const photoOf = (id: string) => (DISH_PHOTOS[id] ? `${origin}/dishes/${id}.jpg` : null);
    const leaderOpt = t.options
      .map((o, i) => ({ o, i, yes: new Set([...o.yes, ...o.votes]).size }))
      .filter((x) => x.yes > 0)
      .sort((a, b) => b.yes - a.yes || a.i - b.i)[0];
    const chosen = t.phase === "locked" ? t.chosen : null;
    return {
      date: t.date,
      phase: t.phase,
      url: page,
      decideAt: t.decideAt,
      groceriesUrl: `${page}/groceries`,
      swiped: finished.size,
      family: t.members.length,
      waiting: t.members.filter((x) => !finished.has(x.id)).map((x) => x.name),
      me: m
        ? {
            name: m.name,
            done: finished.has(m.id),
            cardsLeft: t.options.filter((o) => !o.yes.includes(m.id) && !o.no.includes(m.id)).length,
          }
        : null,
      cards:
        t.phase === "voting"
          ? t.options.map((o) => ({
              name: o.recipe.name,
              emoji: o.recipe.emoji,
              photo: photoOf(o.recipe.id),
              yes: new Set([...o.yes, ...o.votes]).size,
            }))
          : [],
      leader:
        t.phase === "voting" && leaderOpt
          ? { name: leaderOpt.o.recipe.name, yes: leaderOpt.yes, photo: photoOf(leaderOpt.o.recipe.id) }
          : null,
      dish: chosen
        ? {
            name: chosen.name,
            emoji: chosen.emoji,
            totalMin: chosen.totalMin,
            difficulty: chosen.difficulty,
            macros: chosen.macros,
            photo: t.photo ? `${origin}${t.photo.url}` : photoOf(chosen.id),
            recipeUrl: `${page}/recipe/${encodeURIComponent(chosen.id)}`,
            matched: t.matched,
          }
        : null,
      offReason: t.phase === "off" ? (t.offReason ?? "Night off") : null,
      missing: t.phase === "locked" ? t.grocery.filter((g) => !g.checked).map((g) => g.label) : [],
    };
  }
}

/** How many cards a day starts with. */
const DECK_SIZE = 4;
const MATCH_REASON = "It's a match: everyone said yes";
/** Marks a day someone re-opened with "Change dinner", so the deadline doesn't decide it again. */
const REOPENED = "reopened";

/** "16:00" → "4 pm", "18:30" → "6:30 pm". */
function clockText(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const MAX_PHOTO_BYTES = 400_000;

/** Recognises JPEG, PNG and WebP by their first bytes, so a wrong file type is refused. */
function imageKind(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const ascii = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  return null;
}

// Data access: small functions over D1 with prepared statements.

import type { Member, PlanStatus, RatingScore, Recipe, Settings } from "../../shared/types";
import type { PantryStatus, GroceryLine } from "../engine/grocery";
import type { Vote } from "../engine/rules";

export interface Household {
  id: string;
  token: string;
  name: string;
  settings: Settings;
}

export interface Plan {
  date: string;
  status: PlanStatus;
  optionIds: string[];
  otherRounds: number;
  chosenId: string | null;
  lockReason: string | null;
  offReason: string | null;
}

export interface StoredRecipe {
  recipe: Recipe;
  never: boolean;
}

export interface GroceryRow extends GroceryLine {
  checked: boolean;
}

export class Repo {
  constructor(private db: D1Database) {}

  async householdByToken(token: string): Promise<Household | null> {
    const row = await this.db
      .prepare("SELECT id, token, name, settings_json FROM households WHERE token = ?")
      .bind(token)
      .first<{ id: string; token: string; name: string; settings_json: string }>();
    return row ? { id: row.id, token: row.token, name: row.name, settings: JSON.parse(row.settings_json) } : null;
  }

  async saveSettings(householdId: string, settings: Settings): Promise<void> {
    await this.db.prepare("UPDATE households SET settings_json = ? WHERE id = ?").bind(JSON.stringify(settings), householdId).run();
  }

  async allHouseholds(): Promise<Household[]> {
    const { results } = await this.db
      .prepare("SELECT id, token, name, settings_json FROM households")
      .all<{ id: string; token: string; name: string; settings_json: string }>();
    return results.map((r) => ({ id: r.id, token: r.token, name: r.name, settings: JSON.parse(r.settings_json) }));
  }

  async members(householdId: string): Promise<Member[]> {
    const { results } = await this.db
      .prepare("SELECT * FROM members WHERE household_id = ? ORDER BY sort, name")
      .bind(householdId)
      .all<Record<string, string | number>>();
    return results.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      isCook: Number(r.is_cook) === 1,
      diet: r.diet as Member["diet"],
      allergies: JSON.parse(String(r.allergies_json)),
      avoid: JSON.parse(String(r.avoid_json)),
      dislikes: JSON.parse(String(r.dislikes_json)),
    }));
  }

  async updateMember(householdId: string, m: Member): Promise<boolean> {
    const res = await this.db
      .prepare(
        `UPDATE members SET name = ?, is_cook = ?, diet = ?, allergies_json = ?, avoid_json = ?, dislikes_json = ?
         WHERE household_id = ? AND id = ?`,
      )
      .bind(
        m.name,
        m.isCook ? 1 : 0,
        m.diet,
        JSON.stringify(m.allergies),
        JSON.stringify(m.avoid),
        JSON.stringify(m.dislikes),
        householdId,
        m.id,
      )
      .run();
    return res.meta.changes > 0;
  }

  async recipes(householdId: string): Promise<StoredRecipe[]> {
    const { results } = await this.db
      .prepare("SELECT data_json, never FROM recipes WHERE household_id = ?")
      .bind(householdId)
      .all<{ data_json: string; never: number }>();
    return results.map((r) => ({ recipe: JSON.parse(r.data_json), never: r.never === 1 }));
  }

  async setNever(householdId: string, recipeId: string, never: boolean): Promise<boolean> {
    const res = await this.db
      .prepare("UPDATE recipes SET never = ? WHERE household_id = ? AND id = ?")
      .bind(never ? 1 : 0, householdId, recipeId)
      .run();
    return res.meta.changes > 0;
  }

  async pantry(householdId: string): Promise<Map<string, PantryStatus>> {
    const { results } = await this.db
      .prepare("SELECT name, status FROM pantry WHERE household_id = ?")
      .bind(householdId)
      .all<{ name: string; status: PantryStatus }>();
    return new Map(results.map((r) => [r.name, r.status]));
  }

  async setPantry(householdId: string, name: string, status: PantryStatus | null): Promise<void> {
    if (status === null) {
      await this.db.prepare("DELETE FROM pantry WHERE household_id = ? AND name = ?").bind(householdId, name).run();
      return;
    }
    await this.db
      .prepare(
        `INSERT INTO pantry (household_id, name, status) VALUES (?, ?, ?)
         ON CONFLICT (household_id, name) DO UPDATE SET status = excluded.status`,
      )
      .bind(householdId, name, status)
      .run();
  }

  async plan(householdId: string, date: string): Promise<Plan | null> {
    const row = await this.db
      .prepare("SELECT * FROM plans WHERE household_id = ? AND date = ?")
      .bind(householdId, date)
      .first<Record<string, string | number | null>>();
    return row ? toPlan(row) : null;
  }

  /** Finished days (decided or night off) before a date, newest first. */
  async pastPlans(householdId: string, beforeDate: string, limit: number): Promise<Plan[]> {
    const { results } = await this.db
      .prepare("SELECT * FROM plans WHERE household_id = ? AND date < ? AND status IN ('locked', 'off') ORDER BY date DESC LIMIT ?")
      .bind(householdId, beforeDate, limit)
      .all<Record<string, string | number | null>>();
    return results.map(toPlan);
  }

  async openPlansBefore(householdId: string, date: string): Promise<Plan[]> {
    const { results } = await this.db
      .prepare("SELECT * FROM plans WHERE household_id = ? AND date < ? AND status = 'open'")
      .bind(householdId, date)
      .all<Record<string, string | number | null>>();
    return results.map(toPlan);
  }

  /** Inserts the plan only if none exists for the date; returns the stored plan either way. */
  async createPlanIfMissing(householdId: string, plan: Plan): Promise<Plan> {
    await this.db
      .prepare(
        `INSERT OR IGNORE INTO plans (household_id, date, status, option_ids_json, other_rounds, chosen_id, lock_reason, off_reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        householdId,
        plan.date,
        plan.status,
        JSON.stringify(plan.optionIds),
        plan.otherRounds,
        plan.chosenId,
        plan.lockReason,
        plan.offReason,
      )
      .run();
    return (await this.plan(householdId, plan.date))!;
  }

  async savePlan(householdId: string, plan: Plan): Promise<void> {
    await this.db
      .prepare(
        `UPDATE plans SET status = ?, option_ids_json = ?, other_rounds = ?, chosen_id = ?, lock_reason = ?, off_reason = ?
         WHERE household_id = ? AND date = ?`,
      )
      .bind(
        plan.status,
        JSON.stringify(plan.optionIds),
        plan.otherRounds,
        plan.chosenId,
        plan.lockReason,
        plan.offReason,
        householdId,
        plan.date,
      )
      .run();
  }

  /** Locked dinners on or after a date: [date, recipeId]. */
  async cookedSince(householdId: string, sinceDate: string): Promise<{ date: string; recipeId: string }[]> {
    const { results } = await this.db
      .prepare(
        "SELECT date, chosen_id FROM plans WHERE household_id = ? AND status = 'locked' AND chosen_id IS NOT NULL AND date >= ?",
      )
      .bind(householdId, sinceDate)
      .all<{ date: string; chosen_id: string }>();
    return results.map((r) => ({ date: r.date, recipeId: r.chosen_id }));
  }

  /** Every past rating, joined to the dish that was cooked that day. */
  async ratingsByRecipe(householdId: string): Promise<Map<string, RatingScore[]>> {
    const { results } = await this.db
      .prepare(
        `SELECT p.chosen_id AS recipe_id, r.score AS score FROM ratings r
         JOIN plans p ON p.household_id = r.household_id AND p.date = r.date
         WHERE r.household_id = ? AND p.chosen_id IS NOT NULL`,
      )
      .bind(householdId)
      .all<{ recipe_id: string; score: RatingScore }>();
    const map = new Map<string, RatingScore[]>();
    for (const r of results) map.set(r.recipe_id, [...(map.get(r.recipe_id) ?? []), r.score]);
    return map;
  }

  async votes(householdId: string, date: string): Promise<Vote[]> {
    const { results } = await this.db
      .prepare("SELECT member_id, recipe_id FROM votes WHERE household_id = ? AND date = ?")
      .bind(householdId, date)
      .all<{ member_id: string; recipe_id: string }>();
    return results.map((r) => ({ memberId: r.member_id, recipeId: r.recipe_id }));
  }

  async setVote(householdId: string, date: string, vote: Vote): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO votes (household_id, date, member_id, recipe_id) VALUES (?, ?, ?, ?)
         ON CONFLICT (household_id, date, member_id) DO UPDATE SET recipe_id = excluded.recipe_id`,
      )
      .bind(householdId, date, vote.memberId, vote.recipeId)
      .run();
  }

  async deleteVotesFor(householdId: string, date: string, recipeId: string): Promise<void> {
    await this.db
      .prepare("DELETE FROM votes WHERE household_id = ? AND date = ? AND recipe_id = ?")
      .bind(householdId, date, recipeId)
      .run();
  }

  async grocery(householdId: string, date: string): Promise<GroceryRow[]> {
    const { results } = await this.db
      .prepare("SELECT item_key, label, detail, checked FROM grocery WHERE household_id = ? AND date = ? ORDER BY label")
      .bind(householdId, date)
      .all<{ item_key: string; label: string; detail: string; checked: number }>();
    return results.map((r) => ({ key: r.item_key, label: r.label, detail: r.detail, checked: r.checked === 1 }));
  }

  async replaceGrocery(householdId: string, date: string, lines: GroceryLine[]): Promise<void> {
    const stmts = [this.db.prepare("DELETE FROM grocery WHERE household_id = ? AND date = ?").bind(householdId, date)];
    for (const l of lines) {
      stmts.push(
        this.db
          .prepare("INSERT INTO grocery (household_id, date, item_key, label, detail, checked) VALUES (?, ?, ?, ?, ?, 0)")
          .bind(householdId, date, l.key, l.label, l.detail),
      );
    }
    await this.db.batch(stmts);
  }

  async setGroceryChecked(householdId: string, date: string, key: string, checked: boolean): Promise<boolean> {
    const res = await this.db
      .prepare("UPDATE grocery SET checked = ? WHERE household_id = ? AND date = ? AND item_key = ?")
      .bind(checked ? 1 : 0, householdId, date, key)
      .run();
    return res.meta.changes > 0;
  }

  async ratings(householdId: string, date: string): Promise<{ memberId: string; score: RatingScore }[]> {
    const { results } = await this.db
      .prepare("SELECT member_id, score FROM ratings WHERE household_id = ? AND date = ?")
      .bind(householdId, date)
      .all<{ member_id: string; score: RatingScore }>();
    return results.map((r) => ({ memberId: r.member_id, score: r.score }));
  }

  async setRating(householdId: string, date: string, memberId: string, score: RatingScore): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO ratings (household_id, date, member_id, score) VALUES (?, ?, ?, ?)
         ON CONFLICT (household_id, date, member_id) DO UPDATE SET score = excluded.score`,
      )
      .bind(householdId, date, memberId, score)
      .run();
  }

  // ---- Swipes: a yes or no from each member on each card of the day's deck ----

  async likes(householdId: string, date: string): Promise<{ memberId: string; recipeId: string; yes: boolean }[]> {
    const { results } = await this.db
      .prepare("SELECT member_id, recipe_id, yes FROM likes WHERE household_id = ? AND date = ?")
      .bind(householdId, date)
      .all<{ member_id: string; recipe_id: string; yes: number }>();
    return results.map((r) => ({ memberId: r.member_id, recipeId: r.recipe_id, yes: r.yes === 1 }));
  }

  /** Saves a yes/no, or clears it when `yes` is null (undo). */
  async setLike(householdId: string, date: string, memberId: string, recipeId: string, yes: boolean | null): Promise<void> {
    if (yes === null) {
      await this.db
        .prepare("DELETE FROM likes WHERE household_id = ? AND date = ? AND member_id = ? AND recipe_id = ?")
        .bind(householdId, date, memberId, recipeId)
        .run();
      return;
    }
    await this.db
      .prepare(
        `INSERT INTO likes (household_id, date, member_id, recipe_id, yes) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (household_id, date, member_id, recipe_id) DO UPDATE SET yes = excluded.yes`,
      )
      .bind(householdId, date, memberId, recipeId, yes ? 1 : 0)
      .run();
  }

  // ---- Family photos ----

  /** Which of these days have a photo: date -> who took it and when (used to bust caches). */
  async photoMeta(householdId: string, from: string, to: string): Promise<Map<string, { memberId: string; version: number }>> {
    const { results } = await this.db
      .prepare("SELECT date, member_id, created_at FROM photos WHERE household_id = ? AND date >= ? AND date <= ?")
      .bind(householdId, from, to)
      .all<{ date: string; member_id: string; created_at: number }>();
    return new Map(results.map((r) => [r.date, { memberId: r.member_id, version: r.created_at }]));
  }

  async photo(householdId: string, date: string): Promise<{ mime: string; data: Uint8Array } | null> {
    const row = await this.db
      .prepare("SELECT mime, data FROM photos WHERE household_id = ? AND date = ?")
      .bind(householdId, date)
      .first<{ mime: string; data: ArrayBuffer | number[] }>();
    if (!row) return null;
    return { mime: row.mime, data: row.data instanceof ArrayBuffer ? new Uint8Array(row.data) : Uint8Array.from(row.data) };
  }

  /** Saves a day's photo, replacing any earlier one. */
  async savePhoto(householdId: string, date: string, memberId: string, mime: string, data: Uint8Array, now: number): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO photos (household_id, date, member_id, mime, data, created_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (household_id, date) DO UPDATE SET member_id = excluded.member_id, mime = excluded.mime,
           data = excluded.data, created_at = excluded.created_at`,
      )
      .bind(householdId, date, memberId, mime, data, now)
      .run();
  }

  async deletePhoto(householdId: string, date: string): Promise<boolean> {
    const r = await this.db.prepare("DELETE FROM photos WHERE household_id = ? AND date = ?").bind(householdId, date).run();
    return (r.meta.changes ?? 0) > 0;
  }

  async ratingsBetween(householdId: string, from: string, to: string): Promise<Map<string, { memberId: string; score: RatingScore }[]>> {
    const { results } = await this.db
      .prepare("SELECT date, member_id, score FROM ratings WHERE household_id = ? AND date >= ? AND date <= ?")
      .bind(householdId, from, to)
      .all<{ date: string; member_id: string; score: RatingScore }>();
    const out = new Map<string, { memberId: string; score: RatingScore }[]>();
    for (const r of results) out.set(r.date, [...(out.get(r.date) ?? []), { memberId: r.member_id, score: r.score }]);
    return out;
  }

  /** Finished days (decided or a night off) between two dates, oldest first. */
  async plansBetween(householdId: string, from: string, to: string): Promise<Plan[]> {
    const { results } = await this.db
      .prepare("SELECT * FROM plans WHERE household_id = ? AND date >= ? AND date <= ? AND status IN ('locked', 'off') ORDER BY date")
      .bind(householdId, from, to)
      .all<Record<string, string | number | null>>();
    return results.map(toPlan);
  }
}

function toPlan(row: Record<string, string | number | null>): Plan {
  return {
    date: String(row.date),
    status: row.status as PlanStatus,
    optionIds: JSON.parse(String(row.option_ids_json)),
    otherRounds: Number(row.other_rounds),
    chosenId: (row.chosen_id as string | null) ?? null,
    lockReason: (row.lock_reason as string | null) ?? null,
    offReason: (row.off_reason as string | null) ?? null,
  };
}

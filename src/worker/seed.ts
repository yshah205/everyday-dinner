// Creates the placeholder household for local development.

import { DEFAULT_SETTINGS, DEV_TOKEN, SEED_MEMBERS, SEED_PANTRY, SEED_RECIPES } from "./seed-data";

export const DEV_HOUSEHOLD_ID = "h-dev";

export async function seedDevHousehold(db: D1Database): Promise<void> {
  const existing = await db.prepare("SELECT id FROM households WHERE token = ?").bind(DEV_TOKEN).first<{ id: string }>();
  if (existing) return addNewDishes(db, existing.id);
  const id = DEV_HOUSEHOLD_ID;
  const stmts: D1PreparedStatement[] = [
    db
      .prepare("INSERT INTO households (id, token, name, settings_json) VALUES (?, ?, ?, ?)")
      .bind(id, DEV_TOKEN, "Our family", JSON.stringify(DEFAULT_SETTINGS)),
  ];
  SEED_MEMBERS.forEach((m, i) =>
    stmts.push(
      db
        .prepare(
          `INSERT INTO members (id, household_id, name, is_cook, diet, allergies_json, avoid_json, dislikes_json, sort)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(m.id, id, m.name, m.isCook ? 1 : 0, m.diet, JSON.stringify(m.allergies), JSON.stringify(m.avoid), JSON.stringify(m.dislikes), i),
    ),
  );
  for (const r of SEED_RECIPES) {
    stmts.push(db.prepare("INSERT INTO recipes (id, household_id, data_json) VALUES (?, ?, ?)").bind(r.id, id, JSON.stringify(r)));
  }
  for (const [name, status] of SEED_PANTRY) {
    stmts.push(db.prepare("INSERT INTO pantry (household_id, name, status) VALUES (?, ?, ?)").bind(id, name, status));
  }
  await db.batch(stmts);
}

/** Dishes added to the starter list later reach a family that already exists (nothing is changed or re-added). */
async function addNewDishes(db: D1Database, householdId: string): Promise<void> {
  const row = await db.prepare("SELECT COUNT(*) AS n FROM recipes WHERE household_id = ?").bind(householdId).first<{ n: number }>();
  if ((row?.n ?? 0) >= SEED_RECIPES.length) return;
  await db.batch(
    SEED_RECIPES.map((r) =>
      db.prepare("INSERT OR IGNORE INTO recipes (id, household_id, data_json) VALUES (?, ?, ?)").bind(r.id, householdId, JSON.stringify(r)),
    ),
  );
}

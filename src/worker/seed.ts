// Creates the placeholder household for local development.

import { DEFAULT_SETTINGS, DEV_TOKEN, SEED_MEMBERS, SEED_PANTRY, SEED_RECIPES } from "./seed-data";

export const DEV_HOUSEHOLD_ID = "h-dev";

export async function seedDevHousehold(db: D1Database): Promise<void> {
  const existing = await db
    .prepare("SELECT id, json_extract(settings_json, '$.starterVersion') AS v FROM households WHERE token = ?")
    .bind(DEV_TOKEN)
    .first<{ id: string; v: string | null }>();
  if (existing) return existing.v === STARTER_VERSION ? undefined : refreshStarterDishes(db, existing.id);
  const id = DEV_HOUSEHOLD_ID;
  const stmts: D1PreparedStatement[] = [
    db
      .prepare("INSERT INTO households (id, token, name, settings_json) VALUES (?, ?, ?, ?)")
      .bind(id, DEV_TOKEN, "Our family", JSON.stringify({ ...DEFAULT_SETTINGS, starterVersion: STARTER_VERSION })),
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

/** A fingerprint of the starter dishes: it changes whenever a dish is added or its recipe is improved. */
const STARTER_VERSION = fingerprint(JSON.stringify(SEED_RECIPES));

/**
 * Brings a family that already exists up to date with the starter dishes: new ones are added and
 * improved recipes replace old copies. The family's own choices ("never suggest") are kept.
 * Runs once per change to the starter list, not on every request.
 */
async function refreshStarterDishes(db: D1Database, householdId: string): Promise<void> {
  await db.batch([
    ...SEED_RECIPES.map((r) =>
      db
        .prepare(
          `INSERT INTO recipes (id, household_id, data_json) VALUES (?, ?, ?)
           ON CONFLICT (household_id, id) DO UPDATE SET data_json = excluded.data_json`,
        )
        .bind(r.id, householdId, JSON.stringify(r)),
    ),
    db
      .prepare("UPDATE households SET settings_json = json_set(settings_json, '$.starterVersion', ?) WHERE id = ?")
      .bind(STARTER_VERSION, householdId),
  ]);
}

function fingerprint(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36) + ":" + text.length;
}

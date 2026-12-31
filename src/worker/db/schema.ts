// Database tables. Created on first use with IF NOT EXISTS, which is enough for the
// local prototype; real migrations come with hosting.

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS households (
    id TEXT PRIMARY KEY,
    token TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    settings_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL,
    name TEXT NOT NULL,
    is_cook INTEGER NOT NULL DEFAULT 0,
    diet TEXT NOT NULL DEFAULT 'none',
    allergies_json TEXT NOT NULL DEFAULT '[]',
    avoid_json TEXT NOT NULL DEFAULT '[]',
    dislikes_json TEXT NOT NULL DEFAULT '[]',
    sort INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS recipes (
    id TEXT NOT NULL,
    household_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    never INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (household_id, id)
  )`,
  `CREATE TABLE IF NOT EXISTS pantry (
    household_id TEXT NOT NULL,
    name TEXT NOT NULL,
    status TEXT NOT NULL,
    PRIMARY KEY (household_id, name)
  )`,
  `CREATE TABLE IF NOT EXISTS plans (
    household_id TEXT NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL,
    option_ids_json TEXT NOT NULL DEFAULT '[]',
    other_rounds INTEGER NOT NULL DEFAULT 0,
    chosen_id TEXT,
    lock_reason TEXT,
    off_reason TEXT,
    PRIMARY KEY (household_id, date)
  )`,
  `CREATE TABLE IF NOT EXISTS votes (
    household_id TEXT NOT NULL,
    date TEXT NOT NULL,
    member_id TEXT NOT NULL,
    recipe_id TEXT NOT NULL,
    PRIMARY KEY (household_id, date, member_id)
  )`,
  `CREATE TABLE IF NOT EXISTS likes (
    household_id TEXT NOT NULL,
    date TEXT NOT NULL,
    member_id TEXT NOT NULL,
    recipe_id TEXT NOT NULL,
    yes INTEGER NOT NULL,
    PRIMARY KEY (household_id, date, member_id, recipe_id)
  )`,
  `CREATE TABLE IF NOT EXISTS grocery (
    household_id TEXT NOT NULL,
    date TEXT NOT NULL,
    item_key TEXT NOT NULL,
    label TEXT NOT NULL,
    detail TEXT NOT NULL,
    checked INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (household_id, date, item_key)
  )`,
  `CREATE TABLE IF NOT EXISTS ratings (
    household_id TEXT NOT NULL,
    date TEXT NOT NULL,
    member_id TEXT NOT NULL,
    score TEXT NOT NULL,
    PRIMARY KEY (household_id, date, member_id)
  )`,
  // One family photo per dinner, shrunk on the phone first (the server refuses anything over 400 KB).
  `CREATE TABLE IF NOT EXISTS photos (
    household_id TEXT NOT NULL,
    date TEXT NOT NULL,
    member_id TEXT NOT NULL,
    mime TEXT NOT NULL,
    data BLOB NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (household_id, date)
  )`,
];

export const TABLES = ["households", "members", "recipes", "pantry", "plans", "votes", "likes", "grocery", "ratings", "photos"];

/** Creates any missing tables. Cheap (IF NOT EXISTS), so it simply runs on every API request. */
export async function ensureSchema(db: D1Database): Promise<void> {
  await db.batch(STATEMENTS.map((s) => db.prepare(s)));
}

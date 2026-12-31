// The Worker: API routes under /api, the web page for everything else, and the schedule.

import { Hono, type Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import type { Member } from "../shared/types";
import { Repo } from "./db/repo";
import { ensureSchema, TABLES } from "./db/schema";
import { seedDevHousehold } from "./seed";
import { cookieName, keyFor, keyMatches, makePin, pinMatches, validPin, type PinRecord } from "./pin";
import { DinnerService, HttpError } from "./service";
import type { Household } from "./db/repo";

export interface Env {
  DB: D1Database;
  DEV_MODE?: string;
  SEED_FAMILY?: string;
  /** "1" turns on the daily schedule (decide at 2 pm). Off while developing. */
  SCHEDULE?: string;
}

type AppEnv = { Bindings: Env; Variables: { service: DinnerService; household: Household; repo: Repo } };

const isDev = (env: Env) => env.DEV_MODE === "1";

/** The current time. Locally, a test or the page can override it with the x-debug-now header. */
function clock(c: Context<AppEnv>): Date {
  const override = c.req.header("x-debug-now");
  if (override && isDev(c.env)) {
    const d = new Date(override);
    if (Number.isNaN(d.getTime())) throw new HttpError(400, "Invalid x-debug-now");
    return d;
  }
  return new Date();
}

/** The schedule is on in the family's copy. Locally, a test can turn it on with x-debug-schedule. */
function schedule(c: Context<AppEnv>): boolean {
  if (c.env.SCHEDULE === "1") return true;
  return isDev(c.env) && c.req.header("x-debug-schedule") === "1";
}

async function body(c: Context<AppEnv>): Promise<Record<string, unknown>> {
  try {
    const b = await c.req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
  } catch {
    throw new HttpError(400, "Expected a JSON body");
  }
}

const app = new Hono<AppEnv>();

app.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Something went wrong" }, 500);
});

app.use("/api/*", async (c, next) => {
  await ensureSchema(c.env.DB);
  if (isDev(c.env) || c.env.SEED_FAMILY === "1") await seedDevHousehold(c.env.DB);
  await next();
});

app.post("/api/dev/reset", async (c) => {
  if (!isDev(c.env)) throw new HttpError(404, "Not found");
  await c.env.DB.batch(TABLES.map((t) => c.env.DB.prepare(`DROP TABLE IF EXISTS ${t}`)));
  await ensureSchema(c.env.DB);
  await seedDevHousehold(c.env.DB);
  return c.json({ ok: true });
});

const family = new Hono<AppEnv>();

family.use("*", async (c, next) => {
  const token = c.req.param("token") ?? "";
  const repo = new Repo(c.env.DB);
  const household = await repo.householdByToken(token);
  if (!household) throw new HttpError(404, "Family not found");
  c.set("household", household);
  c.set("repo", repo);
  c.set("service", new DinnerService(repo, household, clock(c), schedule(c)));
  // With a family PIN set, every request needs this phone's key, except checking and unlocking.
  const open = c.req.path.endsWith("/access") || c.req.path.endsWith("/unlock");
  if (household.settings.pin && !open && !(await keyMatches(household.settings.pin, phoneKey(c)))) {
    throw new HttpError(401, "Enter the family PIN");
  }
  await next();
});

/** This phone's key: a cookie in the browser, or a header from the widget. */
function phoneKey(c: Context<AppEnv>): string | undefined {
  return getCookie(c, cookieName(c.var.household.token)) ?? c.req.header("x-family-key");
}

async function rememberPhone(c: Context<AppEnv>, key: string) {
  const token = c.var.household.token;
  setCookie(c, cookieName(token), key, {
    path: `/api/h/${encodeURIComponent(token)}`,
    maxAge: 365 * 24 * 60 * 60,
    httpOnly: true,
    sameSite: "Lax",
    secure: true,
  });
}

/** Wrong tries are fine: the family asked for no lockout, so it just says so. */
async function requirePin(pin: PinRecord, tried: unknown): Promise<void> {
  if (!(validPin(tried) && (await pinMatches(pin, tried)))) throw new HttpError(401, "Wrong PIN");
}

family.get("/access", async (c) => {
  const pin = c.var.household.settings.pin;
  const unlocked = !pin || (await keyMatches(pin, phoneKey(c)));
  // The app checks this each time it opens: renew the phone's year so a phone in use is never asked again.
  const cookie = getCookie(c, cookieName(c.var.household.token));
  if (pin && unlocked && cookie) await rememberPhone(c, cookie);
  return c.json({ pinSet: !!pin, unlocked });
});

family.post("/unlock", async (c) => {
  const pin = c.var.household.settings.pin;
  if (!pin) return ok(c);
  const b = await body(c);
  await requirePin(pin, b.pin);
  await rememberPhone(c, await keyFor(pin));
  return ok(c);
});

/** Sets the PIN (first time) or changes it (needs the current one). Every other phone must re-enter it. */
family.put("/pin", async (c) => {
  const { repo, household } = c.var;
  const b = await body(c);
  if (!validPin(b.next)) throw new HttpError(400, "The PIN must be 4 digits");
  const current = household.settings.pin;
  if (current) await requirePin(current, b.current);
  const pin = await makePin(b.next);
  await repo.saveSettings(household.id, { ...household.settings, pin });
  await rememberPhone(c, await keyFor(pin));
  return ok(c);
});

/** The key the widget sends with each request (only for a phone that's already unlocked). */
family.get("/widget-key", async (c) => {
  const pin = c.var.household.settings.pin;
  return c.json({ key: pin ? await keyFor(pin) : null });
});

const ok = (c: Context<AppEnv>) => c.json({ ok: true });

family.get("/today", async (c) => c.json(await c.var.service.today()));
family.get("/widget", async (c) => {
  const url = new URL(c.req.url);
  return c.json(await c.var.service.widget(url.origin, c.req.query("member")));
});
family.post("/swipe", async (c) => {
  const b = await body(c);
  return c.json(await c.var.service.swipe(b.memberId, b.recipeId, b.yes ?? null));
});
family.post("/vote", async (c) => {
  const b = await body(c);
  await c.var.service.vote(b.memberId, b.recipeId);
  return ok(c);
});
family.post("/more", async (c) => {
  const b = await body(c);
  await c.var.service.moreOptions(b.memberId, b.mood);
  return ok(c);
});
family.post("/propose", async (c) => {
  const b = await body(c);
  await c.var.service.propose(b.memberId, b.recipeId);
  return ok(c);
});
family.post("/night-off", async (c) => {
  const b = await body(c);
  await c.var.service.setNightOff(b.memberId, b.off, b.reason);
  return ok(c);
});
family.post("/decide", async (c) => {
  const b = await body(c);
  await c.var.service.decide(b.memberId);
  return ok(c);
});
family.post("/undecide", async (c) => {
  const b = await body(c);
  await c.var.service.undecide(b.memberId);
  return ok(c);
});
family.get("/diary", async (c) => c.json(await c.var.service.diary(c.req.query("month"))));
family.get("/photo/:date", async (c) => {
  const p = await c.var.service.photo(c.req.param("date"));
  // The URL carries a version, so phones can keep the photo for good.
  return new Response(p.data, { headers: { "content-type": p.mime, "cache-control": "private, max-age=31536000, immutable" } });
});
family.put("/photo/:date", async (c) => {
  const declared = Number(c.req.header("content-length") ?? 0);
  if (declared > 400_000) throw new HttpError(400, "The photo is too big (400 KB at most)");
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  await c.var.service.addPhoto(c.req.query("memberId"), c.req.param("date"), c.req.header("content-type") ?? "", bytes);
  return ok(c);
});
family.delete("/photo/:date", async (c) => {
  await c.var.service.removePhoto(c.req.query("memberId"), c.req.param("date"));
  return ok(c);
});
family.post("/rate", async (c) => {
  const b = await body(c);
  await c.var.service.rate(b.memberId, b.score, b.date);
  return ok(c);
});
family.post("/never", async (c) => {
  const b = await body(c);
  await c.var.service.never(b.recipeId);
  return ok(c);
});
family.post("/grocery", async (c) => {
  const b = await body(c);
  await c.var.service.checkGrocery(b.key, b.checked);
  return ok(c);
});
family.post("/pantry", async (c) => {
  const b = await body(c);
  await c.var.service.setPantry(b.name, b.status);
  return ok(c);
});
family.get("/recipes", async (c) => c.json(await c.var.service.recipes()));
family.get("/recipes/:id", async (c) => c.json(await c.var.service.recipe(c.req.param("id"))));
family.get("/members", async (c) => c.json(await c.var.service.members()));
family.put("/members/:id", async (c) => {
  const b = await body(c);
  await c.var.service.updateMember(parseMember(c.req.param("id"), b));
  return ok(c);
});

app.route("/api/h/:token", family);
app.all("/api/*", () => {
  throw new HttpError(404, "Not found");
});

function parseMember(id: string, b: Record<string, unknown>): Member {
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  if (typeof b.name !== "string" || !b.name.trim()) throw new HttpError(400, "Name is required");
  const diets = ["none", "vegetarian", "eggetarian", "vegan", "pescatarian"];
  if (!diets.includes(b.diet as string)) throw new HttpError(400, "Unknown diet");
  return {
    id,
    name: b.name.trim().slice(0, 40),
    isCook: b.isCook === true,
    diet: b.diet as Member["diet"],
    allergies: strings(b.allergies) as Member["allergies"],
    avoid: strings(b.avoid) as Member["avoid"],
    dislikes: strings(b.dislikes).map((s) => s.trim().toLowerCase()).filter(Boolean),
  };
}

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;

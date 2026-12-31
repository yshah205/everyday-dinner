// The Worker: API routes under /api, the web page for everything else, and the schedule.

import { Hono, type Context } from "hono";
import type { Member } from "../shared/types";
import { Repo } from "./db/repo";
import { ensureSchema, TABLES } from "./db/schema";
import { seedDevHousehold } from "./seed";
import { DinnerService, HttpError } from "./service";

export interface Env {
  DB: D1Database;
  DEV_MODE?: string;
  SEED_FAMILY?: string;
}

type AppEnv = { Bindings: Env; Variables: { service: DinnerService } };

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
  c.set("service", new DinnerService(repo, household, clock(c)));
  await next();
});

const ok = (c: Context<AppEnv>) => c.json({ ok: true });

family.get("/today", async (c) => c.json(await c.var.service.today()));
family.get("/widget", async (c) => {
  const url = new URL(c.req.url);
  return c.json(await c.var.service.widget(`${url.origin}/h/${c.req.param("token")}`));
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
family.post("/rate", async (c) => {
  const b = await body(c);
  await c.var.service.rate(b.memberId, b.score);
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
  /** Runs every 15 minutes: creates the day's options and locks dinner on time for every family. */
  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    await ensureSchema(env.DB);
    const repo = new Repo(env.DB);
    for (const h of await repo.allHouseholds()) {
      await new DinnerService(repo, h, new Date()).ensureToday();
    }
  },
} satisfies ExportedHandler<Env>;

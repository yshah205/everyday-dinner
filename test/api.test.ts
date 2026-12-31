// End-to-end API tests: real Worker, real (local, isolated) D1 database, a controlled clock.
// Household timezone is America/New_York; Jan 2027 is EST (UTC−5).

import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { TodayView } from "../src/shared/types";
import { SEED_RECIPES } from "../src/worker/seed-data";

const BASE = "http://local/api/h/dev-family";
const MON_EARLY = "2027-01-11T11:00:00Z"; // 06:00 local
const MON_MORNING = "2027-01-11T12:30:00Z"; // 07:30
const MON_AFTER_LOCK = "2027-01-11T16:05:00Z"; // 11:05
const MON_EVENING = "2027-01-12T00:45:00Z"; // 19:45
const TUE_MORNING = "2027-01-12T12:30:00Z"; // Tue 07:30

async function call(path: string, now: string, init: { method?: string; body?: unknown; rawBody?: string } = {}) {
  const res = await exports.default.fetch(
    new Request(`${BASE}${path}`, {
      method: init.method ?? (init.body !== undefined || init.rawBody !== undefined ? "POST" : "GET"),
      headers: { "content-type": "application/json", "x-debug-now": now },
      body: init.rawBody ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
    }),
  );
  return { status: res.status, json: (await res.json()) as any };
}

// Every test starts from the same freshly seeded family.
beforeEach(async () => {
  const res = await exports.default.fetch(new Request("http://local/api/dev/reset", { method: "POST" }));
  expect(res.status).toBe(200);
});

const today = async (now: string) => (await call("/today", now)).json as TodayView;
const recipe = (id: string) => SEED_RECIPES.find((r) => r.id === id)!;

async function updateMember(id: string, change: Record<string, unknown>) {
  const members = (await call("/members", MON_MORNING)).json as { id: string }[];
  const current = members.find((m) => m.id === id);
  return call(`/members/${id}`, MON_MORNING, { method: "PUT", body: { ...current, ...change } });
}

describe("the daily flow", () => {
  it("shows nothing before options time and refuses votes", async () => {
    const t = await today(MON_EARLY);
    expect(t.phase).toBe("early");
    expect(t.options).toEqual([]);
    const v = await call("/vote", MON_EARLY, { body: { memberId: "m1", recipeId: "chana-masala" } });
    expect(v.status).toBe(409);
  });

  it("offers 3 varied options that respect everyone's allergies and avoid lists", async () => {
    const t = await today(MON_MORNING);
    expect(t.phase).toBe("voting");
    expect(t.options).toHaveLength(3);
    expect(new Set(t.options.map((o) => o.recipe.cuisine)).size).toBe(3);
    for (const o of t.options) {
      const r = recipe(o.recipe.id);
      // The family is vegetarian: no meat, fish or eggs.
      for (const c of ["beef", "pork", "poultry", "lamb", "fish", "shellfish", "egg"]) expect(r.contains).not.toContain(c);
    }
    for (const o of t.options) expect(o.recipe.emoji).toMatch(/\S/);
    // Same options for every phone.
    expect((await today(MON_MORNING)).options.map((o) => o.recipe.id)).toEqual(t.options.map((o) => o.recipe.id));
  });

  it("locks to the most-voted dish at lock time and builds a grocery list without staples", async () => {
    const [a, b] = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    for (const m of ["m2", "m3", "m4"]) expect((await call("/vote", MON_MORNING, { body: { memberId: m, recipeId: a } })).status).toBe(200);
    await call("/vote", MON_MORNING, { body: { memberId: "m1", recipeId: b } });
    const t = await today(MON_AFTER_LOCK);
    expect(t.phase).toBe("locked");
    expect(t.chosen?.id).toBe(a);
    expect(t.lockReason).toBe("Most votes (3)");
    const keys = t.grocery.map((g) => g.key);
    expect(keys.length).toBeGreaterThan(0);
    for (const staple of ["salt", "garlic", "basmati rice", "cooking oil"]) expect(keys).not.toContain(staple);
  });

  it("gives a tie to the higher-ranked dish when nobody is the cook", async () => {
    const [a, b] = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    await call("/vote", MON_MORNING, { body: { memberId: "m1", recipeId: b } });
    await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: a } });
    const t = await today(MON_AFTER_LOCK);
    expect(t.chosen?.id).toBe(a);
    expect(t.lockReason).toBe("Tie broken by the higher-ranked suggestion");
  });

  it("gives a tie to the cook, if someone is marked as cook", async () => {
    await updateMember("m1", { isCook: true });
    const [a, b] = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: a } });
    await call("/vote", MON_MORNING, { body: { memberId: "m3", recipeId: a } });
    await call("/vote", MON_MORNING, { body: { memberId: "m4", recipeId: b } });
    await call("/vote", MON_MORNING, { body: { memberId: "m1", recipeId: b } }); // m1 is the cook
    const t = await today(MON_AFTER_LOCK);
    expect(t.chosen?.id).toBe(b);
    expect(t.lockReason).toBe("Tie broken by the cook's vote");
  });

  it("still picks dinner when nobody votes", async () => {
    const first = (await today(MON_MORNING)).options[0].recipe.id;
    const t = await today(MON_AFTER_LOCK);
    expect(t.chosen?.id).toBe(first);
    expect(t.lockReason).toMatch(/No votes/);
  });

  it("picks dinner even if nobody opens the app until after lock time", async () => {
    const t = await today(MON_AFTER_LOCK);
    expect(t.phase).toBe("locked");
    expect(t.chosen).not.toBeNull();
  });

  it("lets a member change their vote, then refuses votes after the lock", async () => {
    const [a, b] = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: a } });
    await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: b } });
    const t = await today(MON_MORNING);
    expect(t.options.find((o) => o.recipe.id === a)?.votes).toEqual([]);
    expect(t.options.find((o) => o.recipe.id === b)?.votes).toEqual(["m2"]);
    await today(MON_AFTER_LOCK);
    expect((await call("/vote", MON_AFTER_LOCK, { body: { memberId: "m2", recipeId: a } })).status).toBe(409);
  });

  it("does not repeat yesterday's dinner", async () => {
    const monday = (await today(MON_AFTER_LOCK)).chosen!.id;
    const tuesday = await today(TUE_MORNING);
    expect(tuesday.options.map((o) => o.recipe.id)).not.toContain(monday);
  });

  it("moves to the rating phase in the evening and records ratings", async () => {
    await today(MON_AFTER_LOCK);
    expect((await today(MON_EVENING)).phase).toBe("evening");
    expect((await call("/rate", MON_EVENING, { body: { memberId: "m1", score: "loved" } })).status).toBe(200);
    expect((await today(MON_EVENING)).ratings).toEqual([{ memberId: "m1", score: "loved" }]);
  });
});

describe("when none of the options fit", () => {
  it("adds 3 different options, up to 2 rounds, then asks for a mood instead", async () => {
    const first = (await today(MON_MORNING)).options;
    expect((await call("/more", MON_MORNING, { body: { memberId: "m2" } })).status).toBe(200);
    const t = await today(MON_MORNING);
    expect(t.options).toHaveLength(6);
    const firstMains = first.map((o) => recipe(o.recipe.id).mainIngredient);
    for (const o of t.options.slice(3)) expect(firstMains).not.toContain(recipe(o.recipe.id).mainIngredient);
    expect((await call("/more", MON_MORNING, { body: { memberId: "m2" } })).status).toBe(200);
    const third = await call("/more", MON_MORNING, { body: { memberId: "m2" } });
    expect(third.status).toBe(409);
    expect((await today(MON_MORNING)).canAskOthers).toBe(false);
  });

  it("adds options matching a mood", async () => {
    await today(MON_MORNING);
    expect((await call("/more", MON_MORNING, { body: { memberId: "m2", mood: "light" } })).status).toBe(200);
    const added = (await today(MON_MORNING)).options.slice(3);
    expect(added.length).toBeGreaterThan(0);
    for (const o of added) expect(o.recipe.tags).toContain("light");
  });

  it("lets a member propose a specific dish, but not one that breaks an allergy", async () => {
    await updateMember("m3", { allergies: ["peanut"] });
    await today(MON_MORNING);
    expect((await call("/propose", MON_MORNING, { body: { memberId: "m4", recipeId: "rajma-chawal" } })).status).toBe(200);
    const opt = (await today(MON_MORNING)).options.find((o) => o.recipe.id === "rajma-chawal");
    expect(opt?.votes).toContain("m4");
    const peanut = await call("/propose", MON_MORNING, { body: { memberId: "m4", recipeId: "lemon-rice" } });
    expect(peanut.status).toBe(400);
  });

  it("removes a never-suggest dish from today's options", async () => {
    const target = (await today(MON_MORNING)).options[0].recipe.id;
    await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: target } });
    expect((await call("/never", MON_MORNING, { body: { recipeId: target } })).status).toBe(200);
    expect((await today(MON_MORNING)).options.map((o) => o.recipe.id)).not.toContain(target);
  });
});

describe("nights off and groceries", () => {
  it("a night off clears the plan and the list; undoing it brings options back", async () => {
    await today(MON_MORNING);
    expect((await call("/night-off", MON_MORNING, { body: { memberId: "m1", off: true, reason: "Eating out" } })).status).toBe(200);
    let t = await today(MON_AFTER_LOCK);
    expect(t.phase).toBe("off");
    expect(t.offReason).toBe("Eating out");
    expect(t.grocery).toEqual([]);
    await call("/night-off", MON_AFTER_LOCK, { body: { memberId: "m1", off: false } });
    t = await today(MON_AFTER_LOCK);
    expect(t.phase).toBe("locked"); // undone after lock time: locks right away
    expect(t.chosen).not.toBeNull();
  });

  it("can mark a night off before options arrive", async () => {
    expect((await call("/night-off", MON_EARLY, { body: { memberId: "m1", off: true } })).status).toBe(200);
    expect((await today(MON_MORNING)).phase).toBe("off");
  });

  it("checks items off for everyone and rejects unknown items", async () => {
    const t = await today(MON_AFTER_LOCK);
    const item = t.grocery[0];
    expect((await call("/grocery", MON_AFTER_LOCK, { body: { key: item.key, checked: true } })).status).toBe(200);
    expect((await today(MON_AFTER_LOCK)).grocery.find((g) => g.key === item.key)?.checked).toBe(true);
    expect((await call("/grocery", MON_AFTER_LOCK, { body: { key: "unicorn", checked: true } })).status).toBe(404);
  });
});

describe("recent dinners", () => {
  it("lists finished days newest first, with ratings and nights off", async () => {
    const monDish = (await today(MON_AFTER_LOCK)).chosen!.id;
    await call("/rate", MON_EVENING, { body: { memberId: "m1", score: "loved" } });
    await call("/rate", MON_EVENING, { body: { memberId: "m2", score: "fine" } });
    await call("/night-off", TUE_MORNING, { body: { memberId: "m1", off: true, reason: "Eating out" } });
    expect((await today(TUE_MORNING)).history).toEqual([
      expect.objectContaining({ date: "2027-01-11", dish: expect.objectContaining({ id: monDish }), offReason: null }),
    ]);
    const wed = await today("2027-01-13T12:30:00Z");
    expect(wed.history.map((d) => d.date)).toEqual(["2027-01-12", "2027-01-11"]);
    expect(wed.history[0]).toMatchObject({ dish: null, offReason: "Eating out" });
    expect(wed.history[1].ratings).toHaveLength(2);
  });

  it("is empty on the first day and never includes today", async () => {
    expect((await today(MON_AFTER_LOCK)).history).toEqual([]);
  });
});

describe("family profile", () => {
  it("applies a new diet to the next day's options", async () => {
    expect((await updateMember("m5", { diet: "vegan" })).status).toBe(200);
    const options = (await today(TUE_MORNING)).options;
    expect(options.length).toBeGreaterThan(0);
    for (const o of options) expect(recipe(o.recipe.id).contains).not.toContain("dairy");
  });

  it("rejects an invalid profile", async () => {
    expect((await call("/members/m5", MON_MORNING, { method: "PUT", body: { name: "", diet: "none" } })).status).toBe(400);
    expect((await call("/members/zz", MON_MORNING, { method: "PUT", body: { name: "X", diet: "none" } })).status).toBe(404);
  });
});

describe("bad requests", () => {
  it("rejects unknown members, dishes not on offer, bad JSON and unknown families", async () => {
    const offered = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    const [a] = offered;
    const notOffered = SEED_RECIPES.find((r) => !offered.includes(r.id))!.id;
    expect((await call("/vote", MON_MORNING, { body: { memberId: "nobody", recipeId: a } })).status).toBe(404);
    expect((await call("/vote", MON_MORNING, { body: { memberId: "m1", recipeId: notOffered } })).status).toBe(400);
    expect((await call("/vote", MON_MORNING, { rawBody: "{not json" })).status).toBe(400);
    expect((await call("/rate", MON_MORNING, { body: { memberId: "m1", score: "loved" } })).status).toBe(409);
    const res = await exports.default.fetch(new Request("http://local/api/h/wrong-token/today"));
    expect(res.status).toBe(404);
  });

  it("summarizes the day for the widget", async () => {
    const voting = (await call("/widget", MON_MORNING)).json;
    expect(voting.title).toBe("Tonight's options");
    expect(voting.lines).toHaveLength(4);
    const locked = (await call("/widget", MON_AFTER_LOCK)).json;
    expect(locked.title).toMatch(/^Tonight: /);
    expect(locked.url).toBe("http://local/h/dev-family");
  });
});

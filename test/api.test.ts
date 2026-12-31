// End-to-end API tests: real Worker, real (local, isolated) D1 database, a controlled clock.
// Household timezone is America/New_York; Jan 2027 is EST (UTC−5).

import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { TodayView } from "../src/shared/types";
import { SEED_RECIPES } from "../src/worker/seed-data";

const BASE = "http://local/api/h/dev-family";
const MON_EARLY = "2027-01-11T11:00:00Z"; // 06:00 local
const MON_MORNING = "2027-01-11T12:30:00Z"; // 07:30
const MON_NOON = "2027-01-11T17:00:00Z"; // 12:00
const MON_EVENING = "2027-01-12T00:45:00Z"; // 19:45
const TUE_MORNING = "2027-01-12T12:30:00Z"; // Tue 07:30

async function call(
  path: string,
  now: string,
  init: { method?: string; body?: unknown; rawBody?: string; schedule?: boolean } = {},
) {
  const res = await exports.default.fetch(
    new Request(`${BASE}${path}`, {
      method: init.method ?? (init.body !== undefined || init.rawBody !== undefined ? "POST" : "GET"),
      headers: { "content-type": "application/json", "x-debug-now": now, ...(init.schedule ? { "x-debug-schedule": "1" } : {}) },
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
/** Someone taps "Decide dinner now", then the day as everyone sees it. */
async function decide(now = MON_MORNING) {
  expect((await call("/decide", now, { body: { memberId: "m1" } })).status).toBe(200);
  return today(now);
}
const recipe = (id: string) => SEED_RECIPES.find((r) => r.id === id)!;

async function updateMember(id: string, change: Record<string, unknown>) {
  const members = (await call("/members", MON_MORNING)).json as { id: string }[];
  const current = members.find((m) => m.id === id);
  return call(`/members/${id}`, MON_MORNING, { method: "PUT", body: { ...current, ...change } });
}

describe("the daily flow", () => {
  it("has options at any hour, even very early, and takes votes", async () => {
    const t = await today(MON_EARLY);
    expect(t.phase).toBe("voting");
    expect(t.options).toHaveLength(4);
    const v = await call("/vote", MON_EARLY, { body: { memberId: "m1", recipeId: t.options[0].recipe.id } });
    expect(v.status).toBe(200);
  });

  it("never decides on its own, however late it gets", async () => {
    await today(MON_MORNING);
    const t = await today(MON_EVENING);
    expect(t.phase).toBe("voting");
    expect(t.chosen).toBeNull();
  });

  it("deals a deck of 4 varied options that respect everyone's allergies and avoid lists", async () => {
    const t = await today(MON_MORNING);
    expect(t.phase).toBe("voting");
    expect(t.options).toHaveLength(4);
    // The first cards are all different cuisines.
    expect(new Set(t.options.map((o) => o.recipe.cuisine)).size).toBe(4);
    for (const o of t.options) {
      const r = recipe(o.recipe.id);
      // Everyone is vegetarian (eggs included): never meat or fish.
      for (const c of ["beef", "pork", "poultry", "lamb", "fish", "shellfish"]) expect(r.contains).not.toContain(c);
    }
    for (const o of t.options) expect(o.recipe.emoji).toMatch(/\S/);
    for (const o of t.options) expect(o.recipe.macros).toMatchObject({ kcal: expect.any(Number), protein: expect.any(Number) });
    // Same options for every phone.
    expect((await today(MON_MORNING)).options.map((o) => o.recipe.id)).toEqual(t.options.map((o) => o.recipe.id));
  });

  it("decides the most-voted dish when asked and builds a grocery list without staples", async () => {
    const [a, b] = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    for (const m of ["m2", "m3", "m4"]) expect((await call("/vote", MON_MORNING, { body: { memberId: m, recipeId: a } })).status).toBe(200);
    await call("/vote", MON_MORNING, { body: { memberId: "m1", recipeId: b } });
    const t = await decide();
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
    const t = await decide();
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
    const t = await decide();
    expect(t.chosen?.id).toBe(b);
    expect(t.lockReason).toBe("Tie broken by the cook's vote");
  });

  it("still picks dinner when nobody votes", async () => {
    const first = (await today(MON_MORNING)).options[0].recipe.id;
    const t = await decide();
    expect(t.chosen?.id).toBe(first);
    expect(t.lockReason).toMatch(/No votes/);
  });

  it("finishes a day nobody decided once the next day starts", async () => {
    await today(MON_MORNING);
    expect((await today(TUE_MORNING)).history[0]).toMatchObject({ date: "2027-01-11", dish: expect.any(Object) });
  });

  it("lets a member change their vote, then refuses votes once dinner is decided", async () => {
    const [a, b] = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: a } });
    await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: b } });
    const t = await today(MON_MORNING);
    expect(t.options.find((o) => o.recipe.id === a)?.votes).toEqual([]);
    expect(t.options.find((o) => o.recipe.id === b)?.votes).toEqual(["m2"]);
    await decide();
    expect((await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: a } })).status).toBe(409);
    expect((await call("/decide", MON_MORNING, { body: { memberId: "m1" } })).status).toBe(409);
  });

  it("can change dinner after deciding: back to voting, votes kept, list cleared", async () => {
    const [a] = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    await call("/vote", MON_MORNING, { body: { memberId: "m2", recipeId: a } });
    expect((await decide()).grocery.length).toBeGreaterThan(0);
    expect((await call("/undecide", MON_MORNING, { body: { memberId: "m1" } })).status).toBe(200);
    const t = await today(MON_MORNING);
    expect(t.phase).toBe("voting");
    expect(t.chosen).toBeNull();
    expect(t.grocery).toEqual([]);
    expect(t.options.find((o) => o.recipe.id === a)?.votes).toEqual(["m2"]);
    expect((await call("/undecide", MON_MORNING, { body: { memberId: "m1" } })).status).toBe(409);
  });

  it("does not repeat yesterday's dinner", async () => {
    await today(MON_MORNING);
    const monday = (await decide()).chosen!.id;
    const tuesday = await today(TUE_MORNING);
    expect(tuesday.options.map((o) => o.recipe.id)).not.toContain(monday);
  });

  it("takes ratings as soon as dinner is decided", async () => {
    await today(MON_MORNING);
    await decide();
    expect((await call("/rate", MON_EVENING, { body: { memberId: "m1", score: "loved" } })).status).toBe(200);
    expect((await today(MON_EVENING)).ratings).toEqual([{ memberId: "m1", score: "loved" }]);
  });

  it("takes ratings for last night the next day, but not for older days", async () => {
    await today(MON_MORNING);
    await decide();
    const rateMon = (now: string) => call("/rate", now, { body: { memberId: "m2", score: "fine", date: "2027-01-11" } });
    expect((await rateMon(TUE_MORNING)).status).toBe(200);
    expect((await today(TUE_MORNING)).history[0].ratings).toEqual([{ memberId: "m2", score: "fine" }]);
    expect((await rateMon("2027-01-13T12:30:00Z")).status).toBe(400); // Wednesday: too late
  });

  it("refuses to rate last night when nothing was cooked", async () => {
    await call("/night-off", MON_MORNING, { body: { memberId: "m1", off: true, reason: "Eating out" } });
    const r = await call("/rate", TUE_MORNING, { body: { memberId: "m2", score: "fine", date: "2027-01-11" } });
    expect(r.status).toBe(409);
  });
});

describe("when none of the options fit", () => {
  it("adds 3 different options, up to 2 rounds, then asks for a mood instead", async () => {
    const first = (await today(MON_MORNING)).options;
    expect((await call("/more", MON_MORNING, { body: { memberId: "m2" } })).status).toBe(200);
    const t = await today(MON_MORNING);
    expect(t.options).toHaveLength(7);
    const firstMains = first.map((o) => recipe(o.recipe.id).mainIngredient);
    for (const o of t.options.slice(4)) expect(firstMains).not.toContain(recipe(o.recipe.id).mainIngredient);
    expect((await call("/more", MON_MORNING, { body: { memberId: "m2" } })).status).toBe(200);
    const third = await call("/more", MON_MORNING, { body: { memberId: "m2" } });
    expect(third.status).toBe(409);
    expect((await today(MON_MORNING)).canAskOthers).toBe(false);
  });

  it("adds options matching a mood", async () => {
    await today(MON_MORNING);
    expect((await call("/more", MON_MORNING, { body: { memberId: "m2", mood: "light" } })).status).toBe(200);
    const added = (await today(MON_MORNING)).options.slice(4);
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

  it("shows a dish is switched off, and can start suggesting it again", async () => {
    const dish = async () => (await call("/recipes/poha", MON_MORNING)).json as { never: boolean };
    const listed = async () => ((await call("/recipes", MON_MORNING)).json as { recipe: { id: string }; never: boolean }[]).find((r) => r.recipe.id === "poha")!;
    expect((await dish()).never).toBe(false);
    await call("/never", MON_MORNING, { body: { recipeId: "poha" } });
    expect((await dish()).never).toBe(true);
    expect((await listed()).never).toBe(true);
    expect((await call("/never", MON_MORNING, { body: { recipeId: "poha", never: false } })).status).toBe(200);
    expect((await dish()).never).toBe(false);
    expect((await listed()).never).toBe(false);
  });
});

describe("nights off and groceries", () => {
  it("a night off clears the plan and the list; undoing it brings options back", async () => {
    await today(MON_MORNING);
    expect((await call("/night-off", MON_MORNING, { body: { memberId: "m1", off: true, reason: "Eating out" } })).status).toBe(200);
    let t = await today(MON_NOON);
    expect(t.phase).toBe("off");
    expect(t.offReason).toBe("Eating out");
    expect(t.grocery).toEqual([]);
    await call("/night-off", MON_NOON, { body: { memberId: "m1", off: false } });
    t = await today(MON_NOON);
    expect(t.phase).toBe("voting");
    expect(t.options).toHaveLength(4);
  });

  it("can mark a night off first thing in the morning", async () => {
    expect((await call("/night-off", MON_EARLY, { body: { memberId: "m1", off: true } })).status).toBe(200);
    expect((await today(MON_MORNING)).phase).toBe("off");
  });

  it("checks items off for everyone and rejects unknown items", async () => {
    await today(MON_MORNING);
    const t = await decide();
    const item = t.grocery[0];
    expect((await call("/grocery", MON_NOON, { body: { key: item.key, checked: true } })).status).toBe(200);
    expect((await today(MON_NOON)).grocery.find((g) => g.key === item.key)?.checked).toBe(true);
    expect((await call("/grocery", MON_NOON, { body: { key: "unicorn", checked: true } })).status).toBe(404);
  });
});

describe("recent dinners", () => {
  it("lists finished days newest first, with ratings and nights off", async () => {
    await today(MON_MORNING);
    const monDish = (await decide()).chosen!.id;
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
    expect((await today(MON_NOON)).history).toEqual([]);
  });
});

describe("family profile", () => {
  it("applies a new “doesn't eat” choice to the next day's options", async () => {
    expect((await updateMember("m5", { avoid: ["dairy"] })).status).toBe(200);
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

  it("gives the widget swipe progress, whose turn it is and the leading dish", async () => {
    const deck = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    await call("/swipe", MON_MORNING, { body: { memberId: "m1", recipeId: deck[2], yes: true } });
    let w = (await call("/widget?member=m2", MON_MORNING)).json;
    expect(w).toMatchObject({ phase: "voting", swiped: 0, family: 5, url: "http://local/h/dev-family", dish: null, missing: [] });
    expect(w.waiting).toHaveLength(5);
    expect(w.me).toMatchObject({ done: false, cardsLeft: 4 });
    expect(w.leader).toMatchObject({ name: recipe(deck[2]).name, yes: 1 });
    expect(w.cards).toHaveLength(4);
    expect(w.cards[2]).toMatchObject({ name: recipe(deck[2]).name, yes: 1 });
    // The phone's person can be given by name, in any case.
    const name = w.me.name as string;
    for (const id of deck) await call("/swipe", MON_MORNING, { body: { memberId: "m2", recipeId: id, yes: false } });
    w = (await call(`/widget?member=${name.toUpperCase()}`, MON_MORNING)).json;
    expect(w.me).toEqual({ name, done: true, cardsLeft: 0 });
    expect(w.swiped).toBe(1);
    expect(w.waiting).not.toContain(name);
    // An unknown person just gets the family view.
    expect((await call("/widget?member=nobody", MON_MORNING)).json.me).toBeNull();
  });

  it("gives the widget tonight's dish with photo, macros, links and what to buy", async () => {
    await today(MON_MORNING);
    const chosen = (await decide()).chosen!;
    const w = (await call("/widget", MON_MORNING)).json;
    expect(w.phase).toBe("locked");
    expect(w.leader).toBeNull();
    expect(w.cards).toEqual([]);
    expect(w.dish).toMatchObject({
      name: chosen.name,
      recipeUrl: `http://local/h/dev-family/recipe/${chosen.id}`,
      macros: { kcal: expect.any(Number) },
      matched: false,
    });
    expect(w.dish.photo === null || w.dish.photo === `http://local/dishes/${chosen.id}.jpg`).toBe(true);
    expect(w.groceriesUrl).toBe("http://local/h/dev-family/groceries");
    expect(w.missing.length).toBeGreaterThan(0);
    // A family photo replaces the stock one.
    await putPhoto(MON_MORNING.slice(0, 10), MON_MORNING, JPEG());
    expect((await call("/widget", MON_MORNING)).json.dish.photo).toMatch(/^http:\/\/local\/api\/h\/dev-family\/photo\/2027-01-11\?v=/);
    // A night off.
    await call("/night-off", TUE_MORNING, { body: { memberId: "m1", off: true, reason: "Eating out" } });
    expect((await call("/widget", TUE_MORNING)).json).toMatchObject({ phase: "off", offReason: "Eating out", dish: null });
  });
});

// ---- Family photos and the diary ----

const JPEG = (size = 2000) => {
  const b = new Uint8Array(size);
  b.set([0xff, 0xd8, 0xff, 0xe0]);
  return b;
};
async function putPhoto(date: string, now: string, bytes: Uint8Array, mime = "image/jpeg", memberId = "m1") {
  const res = await exports.default.fetch(
    new Request(`${BASE}/photo/${date}?memberId=${memberId}`, {
      method: "PUT",
      headers: { "content-type": mime, "x-debug-now": now },
      body: bytes,
    }),
  );
  return res.status;
}
const getPhoto = (date: string, now: string) =>
  exports.default.fetch(new Request(`${BASE}/photo/${date}`, { headers: { "x-debug-now": now } }));

describe("family photos", () => {
  it("takes a photo of tonight's dinner once decided, and shows it to everyone", async () => {
    await today(MON_MORNING);
    expect(await putPhoto("2027-01-11", MON_MORNING, JPEG())).toBe(409); // not decided yet
    await decide();
    expect(await putPhoto("2027-01-11", MON_EVENING, JPEG(), "image/jpeg", "m3")).toBe(200);
    const view = await today(MON_EVENING);
    expect(view.photo).toMatchObject({ by: "m3", url: expect.stringContaining("/photo/2027-01-11?v=") });
    const res = await getPhoto("2027-01-11", MON_EVENING);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect((await res.arrayBuffer()).byteLength).toBe(2000);
    // Next morning it shows on yesterday's day.
    expect((await today(TUE_MORNING)).history[0].photo).toMatchObject({ by: "m3" });
  });

  it("replaces the photo, lets it be removed, and accepts last night's but not older", async () => {
    await today(MON_MORNING);
    await decide();
    expect(await putPhoto("2027-01-11", MON_EVENING, JPEG(1000))).toBe(200);
    const first = (await today(MON_EVENING)).photo!.url;
    expect(await putPhoto("2027-01-11", TUE_MORNING, JPEG(3000), "image/jpeg", "m2")).toBe(200); // the next morning is fine
    expect((await (await getPhoto("2027-01-11", TUE_MORNING)).arrayBuffer()).byteLength).toBe(3000);
    expect((await today(TUE_MORNING)).history[0].photo).toMatchObject({ by: "m2" });
    expect((await today(TUE_MORNING)).history[0].photo!.url).not.toBe(first);
    expect((await call("/photo/2027-01-11?memberId=m1", TUE_MORNING, { method: "DELETE" })).status).toBe(200);
    expect((await getPhoto("2027-01-11", TUE_MORNING)).status).toBe(404);
    expect((await call("/photo/2027-01-11?memberId=m1", TUE_MORNING, { method: "DELETE" })).status).toBe(404);
    expect(await putPhoto("2027-01-11", "2027-01-13T12:30:00Z", JPEG())).toBe(400); // two days later: too old
  });

  it("refuses empty, too big, mislabelled or non-image files, and unknown members", async () => {
    await today(MON_MORNING);
    await decide();
    expect(await putPhoto("2027-01-11", MON_EVENING, new Uint8Array(0))).toBe(400);
    expect(await putPhoto("2027-01-11", MON_EVENING, JPEG(400_001))).toBe(400);
    expect(await putPhoto("2027-01-11", MON_EVENING, JPEG(), "image/png")).toBe(400);
    expect(await putPhoto("2027-01-11", MON_EVENING, new TextEncoder().encode("<html>hi</html>"), "text/html")).toBe(400);
    expect(await putPhoto("2027-01-11", MON_EVENING, JPEG(), "image/jpeg", "nobody")).toBe(404);
    expect(await putPhoto("not-a-date", MON_EVENING, JPEG())).toBe(400);
    expect((await today(MON_EVENING)).photo).toBeNull();
  });
});

describe("the diary", () => {
  it("shows a month of finished days with photos and ratings, oldest first", async () => {
    await today(MON_MORNING);
    const mon = (await decide()).chosen!.id;
    await putPhoto("2027-01-11", MON_EVENING, JPEG());
    await call("/rate", MON_EVENING, { body: { memberId: "m1", score: "loved" } });
    await call("/night-off", TUE_MORNING, { body: { memberId: "m1", off: true, reason: "Eating out" } });
    const d = (await call("/diary?month=2027-01", "2027-01-13T12:30:00Z")).json;
    expect(d.month).toBe("2027-01");
    expect(d.members).toHaveLength(5);
    expect(d.days.map((x: any) => x.date)).toEqual(["2027-01-11", "2027-01-12"]);
    expect(d.days[0]).toMatchObject({ dish: expect.objectContaining({ id: mon }), photo: expect.objectContaining({ by: "m1" }) });
    expect(d.days[0].ratings).toEqual([{ memberId: "m1", score: "loved" }]);
    expect(d.days[1]).toMatchObject({ dish: null, offReason: "Eating out", photo: null });
    // Another month is empty; a bad month falls back to this month.
    expect((await call("/diary?month=2026-12", MON_MORNING)).json.days).toEqual([]);
    expect((await call("/diary?month=nonsense", MON_MORNING)).json.month).toBe("2027-01");
  });

  it("tells each option when the family last had it", async () => {
    await today(MON_MORNING);
    await decide();
    expect((await today(TUE_MORNING)).options.every((o) => o.lastHad === null)).toBe(true);
    // Over the next weeks, each option's "last had" must match the diary.
    let seen = 0;
    // Enough days that dishes come round again (there are about 60 to rotate through).
    for (let n = 2; n <= 90; n++) {
      const at = new Date(Date.parse(MON_MORNING) + n * 86_400_000).toISOString();
      const v = await today(at);
      const days: { date: string; dish: { id: string } | null }[] = [];
      for (const month of ["2027-01", "2027-02", "2027-03", "2027-04"]) days.push(...(await call(`/diary?month=${month}`, at)).json.days);
      for (const o of v.options) {
        const last = days.filter((d) => d.dish?.id === o.recipe.id).at(-1)?.date ?? null;
        expect(o.lastHad).toBe(last);
        if (last) seen++;
      }
      await decide(at); // dinner gets decided every day, so the diary fills up
    }
    expect(seen).toBeGreaterThan(0);
  });
});

// ---- Swiping ----

const MEMBERS = ["m1", "m2", "m3", "m4", "m5"];
const swipe = (memberId: string, recipeId: string, yes: boolean | null, now = MON_MORNING) =>
  call("/swipe", now, { body: { memberId, recipeId, yes } });

describe("swiping", () => {
  it("records yes and no on each card, can take one back, and tracks who has finished", async () => {
    const deck = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    expect((await swipe("m1", deck[0], true)).json).toEqual({ matched: false });
    await swipe("m2", deck[0], false);
    let t = await today(MON_MORNING);
    expect(t.options[0]).toMatchObject({ yes: ["m1"], no: ["m2"] });
    expect(t.swipedAll).toEqual([]);
    for (const id of deck) await swipe("m3", id, false);
    expect((await today(MON_MORNING)).swipedAll).toEqual(["m3"]);
    await swipe("m3", deck[3], null); // undo the last one
    t = await today(MON_MORNING);
    expect(t.swipedAll).toEqual([]);
    expect(t.options[3].no).toEqual([]);
    await swipe("m1", deck[0], false); // changed their mind
    expect((await today(MON_MORNING)).options[0].yes).toEqual([]);
    expect(t.phase).toBe("voting");
  });

  it("decides on the spot when everyone says yes to the same dish", async () => {
    const deck = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    const pick = deck[3];
    // Everyone but one says yes: no match yet, whoever is missing (the last or the first).
    for (const m of MEMBERS.slice(0, 4)) expect((await swipe(m, deck[2], true)).json.matched).toBe(false);
    for (const m of MEMBERS.slice(1)) expect((await swipe(m, pick, true)).json.matched).toBe(false);
    await swipe("m1", deck[0], true); // a yes elsewhere is not a match
    expect((await today(MON_MORNING)).phase).toBe("voting");
    expect((await swipe("m1", pick, true)).json).toEqual({ matched: true });
    const t = await today(MON_MORNING);
    expect(t).toMatchObject({ phase: "locked", matched: true, chosen: expect.objectContaining({ id: pick }) });
    expect(t.grocery.length).toBeGreaterThan(0);
    expect((await swipe("m1", deck[1], true)).status).toBe(409); // already decided
  });

  it("without a match, Decide picks the dish with the most yeses, counting votes too", async () => {
    const deck = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    await swipe("m1", deck[3], true);
    await swipe("m2", deck[3], true);
    await swipe("m3", deck[3], true);
    await swipe("m1", deck[0], true);
    await call("/vote", MON_MORNING, { body: { memberId: "m4", recipeId: deck[0] } });
    await swipe("m4", deck[0], true); // a vote and a yes from one person count once
    let t = await decide();
    expect(t.chosen!.id).toBe(deck[3]);
    expect(t.matched).toBe(false);
    expect(t.lockReason).toBe("Most votes (3)");
    // "Change dinner" keeps the swipes; one more yes flips it.
    await call("/undecide", MON_MORNING, { body: { memberId: "m1" } });
    await swipe("m5", deck[0], true);
    await swipe("m2", deck[0], true);
    t = await decide();
    expect(t.chosen!.id).toBe(deck[0]);
  });

  it("refuses dishes not in the deck, unknown members and odd answers", async () => {
    const deck = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    const outside = SEED_RECIPES.find((r) => !deck.includes(r.id))!.id;
    expect((await swipe("m1", outside, true)).status).toBe(400);
    expect((await swipe("nobody", deck[0], true)).status).toBe(404);
    expect((await call("/swipe", MON_MORNING, { body: { memberId: "m1", recipeId: deck[0], yes: "maybe" } })).status).toBe(400);
  });

  it("a proposed dish joins the deck as a yes from whoever proposed it", async () => {
    const deck = (await today(MON_MORNING)).options.map((o) => o.recipe.id);
    const all = (await call("/recipes", MON_MORNING)).json as { recipe: { id: string }; allowed: boolean; never: boolean }[];
    const extra = all.find((r) => r.allowed && !r.never && !deck.includes(r.recipe.id))!.recipe;
    expect((await call("/propose", MON_MORNING, { body: { memberId: "m2", recipeId: extra.id } })).status).toBe(200);
    const card = (await today(MON_MORNING)).options.find((o) => o.recipe.id === extra.id)!;
    expect(card.yes).toEqual(["m2"]);
  });
});

// ---- The daily schedule: dinner is decided the same day, at 2 pm ----

const MON_1PM = "2027-01-11T18:00:00Z"; // 13:00 local
const MON_2PM = "2027-01-11T19:00:00Z"; // 14:00 local
const sched = (path: string, now: string, init: { method?: string; body?: unknown } = {}) => call(path, now, { ...init, schedule: true });

describe("the 2 pm deadline", () => {
  it("decides the dish with the most yeses at 2 pm, not before", async () => {
    const t = (await sched("/today", MON_MORNING)).json as TodayView;
    expect(t.decideAt).toBe("14:00");
    const pick = t.options[3].recipe.id;
    await sched("/swipe", MON_MORNING, { body: { memberId: "m1", recipeId: pick, yes: true } });
    await sched("/swipe", MON_MORNING, { body: { memberId: "m2", recipeId: pick, yes: true } });
    expect((await sched("/today", MON_1PM)).json.phase).toBe("voting");
    const at4 = (await sched("/today", MON_2PM)).json as TodayView;
    expect(at4).toMatchObject({ phase: "locked", decideAt: null, chosen: expect.objectContaining({ id: pick }) });
    expect(at4.lockReason).toBe("Decided at 2 pm: most votes (2)");
    expect(at4.grocery.length).toBeGreaterThan(0);
  });

  it("decides even if the first person opens the app after 2 pm", async () => {
    const t = (await sched("/today", MON_EVENING)).json as TodayView;
    expect(t.phase).toBe("locked");
    expect(t.lockReason).toMatch(/^Decided at 2 pm: /);
  });

  it("leaves it to the family after someone taps Change dinner", async () => {
    await sched("/today", MON_2PM);
    expect((await sched("/undecide", MON_2PM, { body: { memberId: "m1" } })).status).toBe(200);
    const t = (await sched("/today", MON_EVENING)).json as TodayView;
    expect(t).toMatchObject({ phase: "voting", decideAt: null, lockReason: null });
    expect((await sched("/decide", MON_EVENING, { body: { memberId: "m1" } })).status).toBe(200);
  });

  it("a match before 2 pm decides it straight away; a night off is left alone", async () => {
    const pick = ((await sched("/today", MON_MORNING)).json as TodayView).options[0].recipe.id;
    for (const m of MEMBERS) await sched("/swipe", MON_MORNING, { body: { memberId: m, recipeId: pick, yes: true } });
    expect((await sched("/today", MON_MORNING)).json).toMatchObject({ phase: "locked", matched: true });
    await sched("/night-off", TUE_MORNING, { body: { memberId: "m1", off: true, reason: "Eating out" } });
    expect((await sched("/today", "2027-01-12T22:00:00Z")).json.phase).toBe("off");
  });

  it("is off unless switched on (the local test copy)", async () => {
    const t = await today(MON_EVENING);
    expect(t).toMatchObject({ phase: "voting", decideAt: null });
    expect((await call("/widget", MON_EVENING)).json.decideAt).toBeNull();
    expect((await sched("/widget", MON_MORNING)).json.decideAt).toBe("14:00");
  });

  it("never puts a dish that needs overnight soaking in the daily cards", async () => {
    for (let n = 0; n < 30; n++) {
      const at = new Date(Date.parse(MON_MORNING) + n * 86_400_000).toISOString();
      const t = await today(at);
      expect(t.options.map((o) => o.recipe.id)).not.toContain("rajma-chawal");
      await call("/more", at, { body: { memberId: "m1" } });
      expect((await today(at)).options.map((o) => o.recipe.id)).not.toContain("rajma-chawal");
    }
    // It can still be suggested on purpose.
    expect((await call("/propose", "2027-02-11T12:30:00Z", { body: { memberId: "m1", recipeId: "rajma-chawal" } })).status).toBe(200);
  });
});

// ---- The family PIN ----

async function raw(path: string, init: { method?: string; body?: unknown; cookie?: string; key?: string; now?: string } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json", "x-debug-now": init.now ?? MON_MORNING };
  if (init.cookie) headers.cookie = init.cookie;
  if (init.key) headers["x-family-key"] = init.key;
  const res = await exports.default.fetch(
    new Request(`${BASE}${path}`, {
      method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    }),
  );
  return { status: res.status, cookie: res.headers.get("set-cookie"), text: await res.text() };
}
/** "ed_key_dev-family=abc..." from a Set-Cookie header. */
const cookieOf = (setCookie: string | null) => setCookie!.split(";")[0];
const keyOf = (setCookie: string | null) => cookieOf(setCookie).split("=")[1];

describe("the family PIN", () => {
  it("is open until a PIN is set, then every request needs the phone's key", async () => {
    expect(JSON.parse((await raw("/access")).text)).toEqual({ pinSet: false, unlocked: true });
    const set = await raw("/pin", { method: "PUT", body: { next: "4821" } });
    expect(set.status).toBe(200);
    expect(set.cookie).toMatch(/HttpOnly/i);
    expect(set.cookie).toMatch(/Path=\/api\/h\/dev-family/);
    // A stranger with the link gets nothing.
    expect((await raw("/today")).status).toBe(401);
    expect((await raw("/members")).status).toBe(401);
    expect((await raw("/swipe", { body: { memberId: "m1", recipeId: "x", yes: true } })).status).toBe(401);
    expect(JSON.parse((await raw("/access")).text)).toEqual({ pinSet: true, unlocked: false });
    // The phone that set it is remembered; so is a widget sending the key as a header.
    expect((await raw("/today", { cookie: cookieOf(set.cookie) })).status).toBe(200);
    expect((await raw("/today", { key: keyOf(set.cookie) })).status).toBe(200);
    expect((await raw("/today", { key: "0".repeat(64) })).status).toBe(401);
  });

  it("unlocks a new phone with the right PIN only", async () => {
    await raw("/pin", { method: "PUT", body: { next: "4821" } });
    expect((await raw("/unlock", { body: { pin: "1234" } })).status).toBe(401);
    expect((await raw("/unlock", { body: { pin: "48211" } })).status).toBe(401);
    const ok = await raw("/unlock", { body: { pin: "4821" } });
    expect(ok.status).toBe(200);
    expect((await raw("/today", { cookie: cookieOf(ok.cookie) })).status).toBe(200);
    expect(JSON.parse((await raw("/access", { cookie: cookieOf(ok.cookie) })).text).unlocked).toBe(true);
  });

  it("renews a remembered phone each time the app opens, but not a stranger", async () => {
    const set = await raw("/pin", { method: "PUT", body: { next: "4821" } });
    const renewed = await raw("/access", { cookie: cookieOf(set.cookie) });
    expect(renewed.cookie).toMatch(/Max-Age=31536000/);
    expect(cookieOf(renewed.cookie)).toBe(cookieOf(set.cookie));
    expect((await raw("/access")).cookie ?? "").toBe("");
    expect((await raw("/access", { cookie: "ed_key_dev-family=" + "0".repeat(64) })).cookie ?? "").toBe("");
  });

  it("never locks anyone out: the right PIN still works after many wrong tries", async () => {
    await raw("/pin", { method: "PUT", body: { next: "4821" } });
    for (let i = 0; i < 12; i++) expect((await raw("/unlock", { body: { pin: "0000" } })).status).toBe(401);
    expect((await raw("/unlock", { body: { pin: "4821" } })).status).toBe(200);
  });

  it("changes the PIN only with the current one, and signs every other phone out", async () => {
    const first = await raw("/pin", { method: "PUT", body: { next: "4821" } });
    const phone = cookieOf(first.cookie);
    expect((await raw("/pin", { method: "PUT", body: { current: "9999", next: "1357" }, cookie: phone })).status).toBe(401);
    expect((await raw("/pin", { method: "PUT", body: { current: "4821", next: "12a4" }, cookie: phone })).status).toBe(400);
    // Without being unlocked, even the right current PIN can't change it.
    expect((await raw("/pin", { method: "PUT", body: { current: "4821", next: "1357" } })).status).toBe(401);
    const changed = await raw("/pin", { method: "PUT", body: { current: "4821", next: "1357" }, cookie: phone });
    expect(changed.status).toBe(200);
    expect((await raw("/today", { cookie: phone })).status).toBe(401); // old key no longer works
    expect((await raw("/today", { cookie: cookieOf(changed.cookie) })).status).toBe(200);
    expect((await raw("/unlock", { body: { pin: "4821" } })).status).toBe(401);
    expect((await raw("/unlock", { body: { pin: "1357" } })).status).toBe(200);
  });

  it("protects family photos, gives the widget its key, and never sends the PIN to a phone", async () => {
    await today(MON_MORNING);
    await decide();
    await putPhoto("2027-01-11", MON_MORNING, JPEG());
    const set = await raw("/pin", { method: "PUT", body: { next: "4821" } });
    const phone = cookieOf(set.cookie);
    expect((await raw("/photo/2027-01-11")).status).toBe(401);
    expect((await raw("/photo/2027-01-11", { cookie: phone })).status).toBe(200);
    expect(JSON.parse((await raw("/widget-key")).text).error).toBeDefined(); // locked
    const { key } = JSON.parse((await raw("/widget-key", { cookie: phone })).text);
    expect(key).toBe(keyOf(set.cookie));
    expect((await raw("/widget", { key })).status).toBe(200);
    for (const path of ["/today", "/members", "/recipes", "/widget", "/diary", "/access"]) {
      const text = (await raw(path, { cookie: phone })).text;
      expect(text, path).not.toMatch(/"salt"|"hash"|"pin":\{/);
    }
  });
});

describe("new starter dishes", () => {
  type Row = { recipe: { id: string; macros: unknown }; allowed: boolean; never: boolean };
  const recipes = async () => (await call("/recipes", MON_MORNING)).json as Row[];

  it("reach a family that already exists, and improved recipes replace old copies, without undoing its choices", async () => {
    const db = (env as { DB: D1Database }).DB;
    await call("/never", MON_MORNING, { body: { recipeId: "poha" } });
    // Pretend this family was set up before egg bhurji existed and has an old copy of poha.
    await db.prepare("DELETE FROM recipes WHERE id = 'egg-bhurji'").run();
    await db.prepare(`UPDATE recipes SET data_json = json_set(data_json, '$.name', 'Old poha') WHERE id = 'poha'`).run();
    await db.prepare(`UPDATE households SET settings_json = json_set(settings_json, '$.starterVersion', 'old')`).run();
    const all = await recipes();
    expect(all.find((x) => x.recipe.id === "egg-bhurji")).toBeTruthy();
    const poha = all.find((x) => x.recipe.id === "poha")!;
    expect(poha.never).toBe(true);
    expect((poha.recipe as unknown as { name: string }).name).toBe("Kanda poha");
    expect(all).toHaveLength(SEED_RECIPES.length);
  });

  it("leaves the dishes alone once a family is up to date", async () => {
    const db = (env as { DB: D1Database }).DB;
    await recipes();
    await db.prepare("DELETE FROM recipes WHERE id = 'egg-bhurji'").run();
    expect((await recipes()).find((x) => x.recipe.id === "egg-bhurji")).toBeUndefined();
  });

  it("suggests egg bhurji to vegetarians unless someone doesn't eat eggs, and knows its macros", async () => {
    const egg = async () => (await recipes()).find((x) => x.recipe.id === "egg-bhurji")!;
    expect((await egg()).allowed).toBe(true); // the family eats eggs
    expect((await egg()).recipe.macros).not.toBeNull();
    const members = (await call("/members", MON_MORNING)).json as { id: string; diet: string }[];
    await call(`/members/${members[2].id}`, MON_MORNING, { method: "PUT", body: { ...members[2], diet: "vegetarian" } });
    expect((await egg()).allowed).toBe(true); // vegetarian includes eggs
    await call(`/members/${members[2].id}`, MON_MORNING, { method: "PUT", body: { ...members[2], avoid: ["egg"] } });
    expect((await egg()).allowed).toBe(false); // one person stops eating eggs
  });

  it("keeps everyone vegetarian whatever a phone sends, so meat and fish can never be suggested", async () => {
    const members = (await call("/members", MON_MORNING)).json as { id: string; diet: string }[];
    await call(`/members/${members[0].id}`, MON_MORNING, { method: "PUT", body: { ...members[0], diet: "none" } });
    const after = (await call("/members", MON_MORNING)).json as { id: string; diet: string }[];
    expect(after.find((m) => m.id === members[0].id)!.diet).toBe("vegetarian");
  });
});

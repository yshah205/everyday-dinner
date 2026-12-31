import { describe, expect, it } from "vitest";
import type { Member, Recipe } from "../src/shared/types";
import { buildGroceryList, type PantryStatus } from "../src/worker/engine/grocery";
import { isAllowed, pickOptions, rankRecipes, resolveDinner, type RankContext } from "../src/worker/engine/rules";
import { addDays, localNow, toMinutes } from "../src/worker/engine/time";
import { SEED_RECIPES } from "../src/worker/seed-data";
import { TEST_ONLY_RECIPES } from "./fixtures";

const byId = (id: string) => [...SEED_RECIPES, ...TEST_ONLY_RECIPES].find((r) => r.id === id)!;

function member(over: Partial<Member> = {}): Member {
  return { id: "m", name: "M", isCook: false, diet: "none", allergies: [], avoid: [], dislikes: [], ...over };
}

function ctx(over: Partial<RankContext> = {}): RankContext {
  return {
    date: "2027-01-11",
    weeknight: false,
    weeknightMaxMin: 45,
    members: [member()],
    recentIds: new Set(),
    neverIds: new Set(),
    cookedIds: new Set(),
    ratings: new Map(),
    pantryHave: new Set(),
    ...over,
  };
}

describe("hard rules (allergies, diets, avoid)", () => {
  it("excludes a dish containing a member's allergen", () => {
    expect(isAllowed(byId("lemon-rice"), [member({ allergies: ["peanut"] })])).toBe(false);
    expect(isAllowed(byId("chana-masala"), [member({ allergies: ["peanut"] })])).toBe(true);
  });

  it("applies diets: vegetarian allows egg but never meat; not eating egg is a separate choice", () => {
    expect(isAllowed(byId("egg-curry"), [member({ diet: "vegetarian" })])).toBe(true);
    expect(isAllowed(byId("egg-curry"), [member({ diet: "vegetarian", avoid: ["egg"] })])).toBe(false);
    expect(isAllowed(byId("chicken-curry"), [member({ diet: "vegetarian" })])).toBe(false);
    expect(isAllowed(byId("egg-curry"), [member({ diet: "eggetarian" })])).toBe(true);
    expect(isAllowed(byId("palak-paneer"), [member({ diet: "vegan" })])).toBe(false);
    expect(isAllowed(byId("teriyaki-salmon"), [member({ diet: "pescatarian" })])).toBe(true);
  });

  it("applies one member's avoid list to the whole family", () => {
    expect(isAllowed(byId("beef-stir-fry"), [member(), member({ avoid: ["beef"] })])).toBe(false);
  });

  it("never ranks an allergen dish, even when nothing else is left", () => {
    // Every peanut-free dish was cooked recently, so only the peanut dish remains.
    const recent = new Set(SEED_RECIPES.filter((r) => r.id !== "lemon-rice").map((r) => r.id));
    const ranked = rankRecipes(SEED_RECIPES, ctx({ members: [member({ allergies: ["peanut"] })], recentIds: recent }));
    expect(ranked).toEqual([]);
  });
});

describe("ranking", () => {
  it("excludes recently cooked and never-suggest dishes", () => {
    const ranked = rankRecipes(SEED_RECIPES, ctx({ recentIds: new Set(["chana-masala"]), neverIds: new Set(["pav-bhaji"]) }));
    const ids = ranked.map((r) => r.id);
    expect(ids).not.toContain("chana-masala");
    expect(ids).not.toContain("pav-bhaji");
  });

  it("is deterministic for the same day and changes across days", () => {
    const a = rankRecipes(SEED_RECIPES, ctx()).map((r) => r.id);
    const b = rankRecipes(SEED_RECIPES, ctx()).map((r) => r.id);
    const c = rankRecipes(SEED_RECIPES, ctx({ date: "2027-01-12" })).map((r) => r.id);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("ranks long dishes lower on weeknights", () => {
    const long = byId("veg-biryani"); // 60 min
    const short = byId("poha"); // 25 min
    for (const date of ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14"]) {
      const ranked = rankRecipes([long, short], ctx({ date, weeknight: true })).map((r) => r.id);
      expect(ranked).toEqual(["poha", "veg-biryani"]);
    }
  });

  it("ranks a dish someone dislikes below an equivalent one", () => {
    const ranked = rankRecipes([byId("bhindi-masala"), byId("aloo-gobi")], ctx({ members: [member({ dislikes: ["okra"] })] }));
    expect(ranked.map((r) => r.id)).toEqual(["aloo-gobi", "bhindi-masala"]);
  });

  it("ranks a loved dish above a disliked one", () => {
    const ratings = new Map([
      ["aloo-gobi", ["disliked", "disliked"] as const],
      ["bhindi-masala", ["loved", "loved"] as const],
    ]);
    const ranked = rankRecipes(
      [byId("bhindi-masala"), byId("aloo-gobi")],
      ctx({ ratings: new Map([...ratings].map(([k, v]) => [k, [...v]])), cookedIds: new Set(["aloo-gobi", "bhindi-masala"]) }),
    );
    expect(ranked[0].id).toBe("bhindi-masala");
  });
});

describe("picking options", () => {
  const ranked = rankRecipes(SEED_RECIPES, ctx());

  it("returns 3 options with different cuisines and main ingredients when possible", () => {
    const picked = pickOptions(ranked, { count: 3 });
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((r) => r.cuisine)).size).toBe(3);
    expect(new Set(picked.map((r) => r.mainIngredient)).size).toBe(3);
  });

  it("avoids rejected main ingredients and excluded ids", () => {
    const first = pickOptions(ranked, { count: 3 });
    const next = pickOptions(ranked, {
      count: 3,
      excludeIds: new Set(first.map((r) => r.id)),
      avoidMains: new Set(first.map((r) => r.mainIngredient)),
    });
    expect(next).toHaveLength(3);
    for (const r of next) {
      expect(first.map((f) => f.id)).not.toContain(r.id);
      expect(first.map((f) => f.mainIngredient)).not.toContain(r.mainIngredient);
    }
  });

  it("filters by mood", () => {
    const light = pickOptions(ranked, { count: 3, mood: "light" });
    expect(light.length).toBeGreaterThan(0);
    for (const r of light) expect(r.tags).toContain("light");
  });

  it("returns fewer than requested when the pool is small, never duplicates", () => {
    const picked = pickOptions([byId("chana-masala"), byId("dal-tadka")], { count: 3 });
    expect(picked.map((r) => r.id)).toEqual(["chana-masala", "dal-tadka"]);
  });
});

describe("choosing the winner", () => {
  const cook = new Set(["cook"]);

  it("picks the dish with most votes", () => {
    const r = resolveDinner(["a", "b", "c"], [
      { memberId: "x", recipeId: "b" },
      { memberId: "y", recipeId: "b" },
      { memberId: "cook", recipeId: "a" },
    ], cook);
    expect(r?.recipeId).toBe("b");
  });

  it("breaks a tie with the cook's vote", () => {
    const r = resolveDinner(["a", "b"], [
      { memberId: "x", recipeId: "a" },
      { memberId: "y", recipeId: "a" },
      { memberId: "z", recipeId: "b" },
      { memberId: "cook", recipeId: "b" },
    ], cook);
    expect(r).toEqual({ recipeId: "b", reason: "Tie broken by the cook's vote" });
  });

  it("breaks a tie without a cook vote by rank order", () => {
    const r = resolveDinner(["a", "b", "c"], [
      { memberId: "x", recipeId: "c" },
      { memberId: "y", recipeId: "b" },
    ], cook);
    expect(r?.recipeId).toBe("b");
  });

  it("picks the top option when nobody voted", () => {
    expect(resolveDinner(["a", "b"], [], cook)?.recipeId).toBe("a");
  });

  it("ignores votes for dishes that aren't options", () => {
    expect(resolveDinner(["a", "b"], [{ memberId: "x", recipeId: "zzz" }], cook)?.recipeId).toBe("a");
  });

  it("returns null with no options", () => {
    expect(resolveDinner([], [], cook)).toBeNull();
  });
});

describe("grocery list", () => {
  const pantry = new Map<string, PantryStatus>([
    ["garlic", "staple"],
    ["basmati rice", "staple"],
    ["onion", "have"],
    ["tomatoes", "out"],
  ]);

  it("lists only what's missing: skips staples and items we have, keeps items we're out of", () => {
    const keys = buildGroceryList([byId("chana-masala")], pantry).map((l) => l.key);
    expect(keys).not.toContain("garlic");
    expect(keys).not.toContain("basmati rice");
    expect(keys).not.toContain("onion");
    expect(keys).toContain("tomatoes");
    expect(keys).toContain("chickpeas");
  });

  it("merges duplicate ingredients across recipes", () => {
    const lines = buildGroceryList([byId("chana-masala"), { ...byId("chana-masala"), id: "chana-again" }], new Map());
    const chickpeas = lines.filter((l) => l.key === "chickpeas");
    expect(chickpeas).toHaveLength(1);
    expect(chickpeas[0].detail).toBe("4 cans");
  });

  it("shows different units side by side and 'as needed' with no quantity", () => {
    const a: Recipe = { ...byId("dal-tadka"), ingredients: [{ name: "Ginger", qty: 1, unit: "inch" }, { name: "Mint" }] };
    const b: Recipe = { ...byId("dal-tadka"), ingredients: [{ name: "ginger", qty: 10, unit: "g" }] };
    const lines = buildGroceryList([a, b], new Map());
    expect(lines.find((l) => l.key === "ginger")?.detail).toBe("1 inch + 10 g");
    expect(lines.find((l) => l.key === "mint")?.detail).toBe("as needed");
  });
});

describe("time", () => {
  it("uses the household timezone, including across daylight saving", () => {
    expect(localNow(new Date("2027-01-11T12:30:00Z"), "America/New_York")).toEqual({ date: "2027-01-11", minutes: 450, weekday: 1 });
    expect(localNow(new Date("2027-07-12T11:30:00Z"), "America/New_York")).toEqual({ date: "2027-07-12", minutes: 450, weekday: 1 });
    // 2 am UTC is still the previous evening in New York.
    expect(localNow(new Date("2027-01-12T02:00:00Z"), "America/New_York").date).toBe("2027-01-11");
  });

  it("parses HH:MM and rejects bad input", () => {
    expect(toMinutes("07:00")).toBe(420);
    expect(toMinutes("23:59")).toBe(1439);
    expect(() => toMinutes("24:00")).toThrow();
    expect(() => toMinutes("7am")).toThrow();
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2027-01-31", 1)).toBe("2027-02-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });
});

import { describe, expect, it } from "vitest";
import { macrosFor, NUTRITION } from "../src/shared/nutrition";
import { SEED_RECIPES } from "../src/worker/seed-data";

describe("macros", () => {
  it("adds up the ingredients, divides by servings, and assumes oil when none is listed", () => {
    const m = macrosFor({ servings: 2, ingredients: [{ name: "potatoes", qty: 2 }, { name: "ghee", qty: 1, unit: "tbsp" }] });
    const [pk, pp, pc, pf] = NUTRITION["potatoes|"];
    const [gk, , , gf] = NUTRITION["ghee|tbsp"];
    expect(m).toEqual({
      kcal: Math.round((2 * pk + gk) / 2 / 10) * 10,
      protein: Math.round((2 * pp) / 2),
      carbs: Math.round((2 * pc) / 2),
      fat: Math.round((2 * 0.2 + gf) / 2),
    });
    // No fat listed: 2 tbsp of oil (28 g fat) is added for the pot.
    expect(macrosFor({ servings: 1, ingredients: [{ name: "onion", qty: 1 }] })!.fat).toBe(28);
    // An ingredient we have no figures for gives no macros rather than a wrong number.
    expect(macrosFor({ servings: 1, ingredients: [{ name: "unobtainium", qty: 1 }] })).toBeNull();
  });

  it("works out believable macros for every dish", () => {
    for (const r of SEED_RECIPES) {
      const m = macrosFor(r);
      expect(m, r.id).not.toBeNull();
      expect(m!.kcal, r.id).toBeGreaterThanOrEqual(200);
      expect(m!.kcal, r.id).toBeLessThanOrEqual(1100);
      // Calories roughly match 4/4/9 per gram of protein, carbs and fat.
      const fromGrams = 4 * m!.protein + 4 * m!.carbs + 9 * m!.fat;
      expect(Math.abs(fromGrams - m!.kcal) / m!.kcal, r.id).toBeLessThan(0.2);
    }
  });
});

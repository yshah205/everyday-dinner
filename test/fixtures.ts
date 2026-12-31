// Dishes that exist only for tests: they check the diet rules on food our family never cooks.
import type { Recipe } from "../src/shared/types";

const dish = (id: string, contains: Recipe["contains"], minutes = 30): Recipe => ({
  id, name: id, cuisine: "Test", mainIngredient: id, prepMin: 10, cookMin: minutes - 10, totalMin: minutes,
  difficulty: "easy", servings: 5, tags: [], contains, ingredients: [{ name: id }], steps: ["Cook."],
});

export const TEST_ONLY_RECIPES: Recipe[] = [
  dish("egg-curry", ["egg"]),
  dish("chicken-curry", ["poultry"]),
  dish("teriyaki-salmon", ["fish"]),
  dish("beef-stir-fry", ["beef"]),
];

// Rough macros per serving, worked out from each recipe's own ingredient list.
// Values are standard figures (USDA-style) for each ingredient in the unit the recipes use.
// They are estimates: brands, portion sizes and how much oil goes in all change the real numbers.

import type { Recipe } from "./types";

export interface Macros {
  kcal: number;
  protein: number; // grams
  carbs: number; // grams
  fat: number; // grams
}

type Row = [kcal: number, protein: number, carbs: number, fat: number];

/** Per one unit, keyed "name|unit" ("onion|" = one medium onion). "g" rows are per gram. */
export const NUTRITION: Record<string, Row> = {
  "all-purpose flour|cup": [455, 13, 95, 1.2],
  "amchur|tsp": [5, 0, 1, 0],
  "atta|cups": [408, 16, 87, 2.2],
  "basmati rice|cups": [675, 13, 148, 1.1], // uncooked
  "bell pepper|": [30, 1, 7, 0.3],
  "besan|cup": [356, 20, 53, 6],
  "besan|cups": [356, 20, 53, 6],
  "besan|tbsp": [22, 1.3, 3.3, 0.4],
  "biryani masala|tbsp": [20, 1, 3, 1],
  "bottle gourd|": [140, 6, 34, 0.2],
  "butter|tbsp": [102, 0.1, 0, 11.5],
  "cabbage|head": [225, 11, 52, 1],
  "carrots|": [25, 0.6, 6, 0.1],
  "cashews|cup": [786, 21, 45, 63],
  "cashews|tbsp": [49, 1.3, 2.8, 4],
  "cauliflower|head": [150, 11, 30, 1.7],
  "chana dal|tbsp": [43, 2.5, 7, 0.6],
  "chana masala spice|tbsp": [20, 1, 3, 1],
  "chickpeas|cans": [330, 17, 54, 6], // drained
  "chili sauce|tbsp": [10, 0, 2, 0],
  "cilantro|bunch": [12, 1, 2, 0.3],
  "coconut chutney|cup": [400, 4, 16, 36],
  "cooking oil|tbsp": [120, 0, 0, 14],
  "cornstarch|cup": [488, 0.3, 117, 0.1],
  "cornstarch|tbsp": [30, 0, 7, 0],
  "cream|cup": [820, 7, 7, 88],
  "cucumber|": [45, 2, 11, 0.3],
  "cumin seeds|tsp": [8, 0.4, 0.9, 0.5],
  "curry leaves|sprig": [2, 0, 0, 0],
  "dosa batter|quart": [1500, 45, 300, 6],
  "eggplant|large": [140, 5, 33, 1],
  "farsan|cups": [530, 13, 50, 32],
  "fenugreek leaves|bunches": [49, 4.4, 6, 0.9],
  "fenugreek seeds|tsp": [12, 0.9, 2, 0.2],
  "garam masala|tsp": [6, 0.3, 1, 0.3],
  "garlic chutney|cup": [450, 12, 30, 32],
  "garlic|cloves": [4, 0.2, 1, 0],
  "ghee|tbsp": [112, 0, 0, 12.7],
  "ginger|inch": [2, 0, 0.4, 0],
  "eggs|": [72, 6.3, 0.4, 4.8],
  "green chilies|": [2, 0.1, 0.4, 0],
  "green chutney|cup": [80, 4, 14, 1.5],
  "green peas|cup": [117, 8, 21, 0.6],
  "green peas|cups": [117, 8, 21, 0.6],
  "hakka noodles|g": [3.6, 0.12, 0.72, 0.02], // dry
  "handvo flour|cups": [525, 20, 100, 3],
  "jaggery|tbsp": [76, 0, 19, 0],
  "kasuri methi|tbsp": [5, 0.4, 0.8, 0.1],
  "kidney beans|cups": [620, 44, 112, 1.5], // dry
  "lemons|": [17, 0.6, 5, 0.2],
  "mint|bunch": [13, 1, 2, 0.2],
  "misal masala|tbsp": [20, 1, 3, 1],
  "mixed vegetables|cup": [60, 3, 12, 0.3],
  "mixed vegetables|cups": [60, 3, 12, 0.3],
  "moong dal|cup": [720, 50, 130, 2.5], // dry
  "moth bean sprouts|cups": [100, 7, 18, 0.5],
  "mushrooms|g": [0.22, 0.031, 0.033, 0.003],
  "naan|": [262, 8.7, 45, 5],
  "okra|g": [0.33, 0.019, 0.075, 0.002],
  "onion|": [44, 1.2, 10, 0.1],
  "paneer|g": [2.9, 0.19, 0.035, 0.22],
  "papad|": [45, 3, 7, 1], // roasted
  "pav bhaji masala|tbsp": [20, 1, 3, 1],
  "pav buns|": [110, 3.5, 20, 1.8],
  "peanuts|cup": [830, 38, 24, 72],
  "pickle|jar": [60, 0, 2, 6], // the bit eaten with one meal, not the whole jar
  "potatoes|": [163, 4.3, 37, 0.2],
  "sambar powder|tbsp": [20, 1, 3, 1],
  "semolina|cups": [600, 21, 121, 1.8],
  "sesame seeds|tbsp": [52, 1.6, 2.1, 4.5],
  "sev|cup": [245, 6, 22, 15],
  "soy sauce|tbsp": [9, 1.3, 0.8, 0],
  "spinach|bunches": [78, 10, 12, 1.3],
  "spring onions|bunch": [32, 1.8, 7, 0.2],
  "tamarind|tbsp": [15, 0.2, 4, 0],
  "thick poha|cups": [330, 6, 70, 1],
  "tomatoes|": [22, 1.1, 4.8, 0.2],
  "toor dal|cup": [686, 44, 125, 3], // dry
  "toor dal|cups": [686, 44, 125, 3],
  "turmeric|tsp": [9, 0.3, 2, 0.3],
  "yogurt|cups": [150, 8.5, 11.4, 8],
  // Added with the family's own dishes.
  "dried white peas|cups": [680, 48, 120, 2.4],
  "murmura|cups": [55, 0.9, 12.3, 0.1],
  "sugar|tbsp": [48, 0, 12.5, 0],
  "tindora|g": [0.18, 0.012, 0.031, 0.001],
  "whole moong|cup": [700, 48, 125, 2.5],
  "all-purpose flour|cups": [455, 13, 95, 1.2],
  "all-purpose flour|tbsp": [28, 0.8, 6, 0.1],
  "avocados|": [240, 3, 13, 22],
  "black beans|cans": [330, 21, 60, 1.2],
  "cheddar|g": [4.0, 0.25, 0.013, 0.33],
  "chipotle in adobo|tbsp": [15, 0.5, 3, 0.5],
  "corn|cups": [150, 5, 30, 2],
  "enchilada sauce|cups": [80, 2, 12, 3],
  "flour tortillas|": [140, 4, 24, 3.5],
  "fruit salt|tsp": [0, 0, 0, 0],
  "iceberg lettuce|head": [75, 5, 16, 0.8],
  "lasagna sheets|g": [3.7, 0.13, 0.75, 0.015],
  "limes|": [20, 0.5, 7, 0.1],
  "marinara sauce|cups": [130, 3.5, 20, 4],
  "milk|cups": [150, 8, 12, 8],
  "mozzarella|g": [2.8, 0.24, 0.03, 0.2],
  "pani puri masala|tbsp": [15, 0.5, 3, 0.2],
  "pani puri shells|": [18, 0.3, 2.2, 0.9],
  "parmesan|g": [4.2, 0.36, 0.03, 0.28],
  "pasta|g": [3.7, 0.13, 0.75, 0.015],
  "puff pastry sheets|": [1100, 15, 90, 75],
  "ricotta|cups": [430, 28, 8, 32],
  "salsa|cup": [70, 3, 14, 0.4],
  "samosas|": [260, 4, 30, 14],
  "sour cream|cup": [455, 5.5, 10, 45],
  "taco seasoning|tbsp": [20, 0.5, 4, 0.3],
  "taco shells|": [62, 1, 8, 3],
  "tamarind chutney|cup": [300, 1, 74, 0.3],
  "tortilla chips|g": [5, 0.07, 0.63, 0.25],
  "tostada shells|": [60, 1, 7, 3],
  "urad dal|cups": [700, 50, 118, 3],
  "whole urad dal|cup": [680, 50, 118, 3],
  "zucchini|": [33, 2.4, 6, 0.6],
};

/** Most dishes are cooked in oil even when the recipe doesn't list it. */
const ASSUMED_OIL: Row = [240, 0, 0, 28]; // 2 tbsp for the pot
const FATS = new Set(["cooking oil", "ghee", "butter"]);

/** Macros for one serving, or null if any ingredient is missing from the table. */
export function macrosFor(recipe: Pick<Recipe, "ingredients" | "servings">): Macros | null {
  const total: Row = [0, 0, 0, 0];
  const add = (row: Row, times: number) => row.forEach((v, i) => (total[i] += v * times));
  for (const ing of recipe.ingredients) {
    const row = NUTRITION[`${ing.name}|${ing.unit ?? ""}`];
    if (!row) return null;
    add(row, ing.qty ?? 1);
  }
  if (!recipe.ingredients.some((i) => FATS.has(i.name))) add(ASSUMED_OIL, 1);
  const per = (v: number) => v / Math.max(1, recipe.servings);
  return {
    kcal: Math.round(per(total[0]) / 10) * 10,
    protein: Math.round(per(total[1])),
    carbs: Math.round(per(total[2])),
    fat: Math.round(per(total[3])),
  };
}

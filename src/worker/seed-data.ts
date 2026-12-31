// Placeholder family and starter recipes for local development.
// Real family details are entered on the Family page, not stored in git.

import type { Member, Recipe, Settings } from "../shared/types";
import type { PantryStatus } from "./engine/grocery";

export const DEV_TOKEN = "dev-family";

export const DEFAULT_SETTINGS: Settings = {
  timezone: "America/New_York",
  noRepeatDays: 7,
  weeknightMaxMin: 45,
  decideTime: "14:00",
};

/**
 * Dishes that can't be made on the day they're chosen (dried beans soak overnight). Dinner is
 * decided the same day, so these stay out of the daily cards; anyone can still suggest them.
 * The others with prep notes have a shop-bought shortcut in their ingredients (canned
 * chickpeas, ready batter, bought sprouts, handvo flour).
 */
export const NEEDS_OVERNIGHT = new Set(["rajma-chawal"]);

// Real names live in family.local.ts, which git ignores. Without it, placeholders.
const local = import.meta.glob<{ FAMILY_NAMES: string[] }>("./family.local.ts", { eager: true });
const names: string[] = Object.values(local)[0]?.FAMILY_NAMES ?? [];
const nameOf = (i: number) => names[i] ?? `Person ${i + 1}`;

// The whole family is vegetarian and eats eggs (no meat or fish; dairy is fine). Nobody is the set cook.
export const SEED_MEMBERS: Member[] = [0, 1, 2, 3, 4].map((i) => ({
  id: `m${i + 1}`,
  name: nameOf(i),
  isCook: false,
  diet: "eggetarian",
  allergies: [],
  avoid: [],
  dislikes: [],
}));

/** What an Indian kitchen always has: never put on the grocery list. */
export const SEED_STAPLES = [
  "salt",
  "sugar",
  "cooking oil",
  "ghee",
  "cumin seeds",
  "mustard seeds",
  "hing",
  "turmeric",
  "red chili powder",
  "coriander powder",
  "garam masala",
  "basmati rice",
  "atta",
  "garlic",
];

export const SEED_PANTRY: [string, PantryStatus][] = SEED_STAPLES.map((n) => [n, "staple"]);

type R = Omit<Recipe, "totalMin" | "servings"> & { servings?: number };
const r = (x: R): Recipe => ({ servings: 5, ...x, totalMin: x.prepMin + x.cookMin });

// Common ingredients, written once.
const onion = (qty: number) => ({ name: "onion", qty });
const tomatoes = (qty: number) => ({ name: "tomatoes", qty });
const ginger = { name: "ginger", qty: 1, unit: "inch" };
const greenChilies = { name: "green chilies", qty: 3 };
const cilantro = { name: "cilantro", qty: 1, unit: "bunch" };
const curryLeaves = { name: "curry leaves", qty: 1, unit: "sprig" };
const rice = { name: "basmati rice", qty: 2, unit: "cups" };
const roti = { name: "atta", qty: 3, unit: "cups", allergens: ["gluten" as const] };
const ghee = { name: "ghee", qty: 2, unit: "tbsp", allergens: ["dairy" as const] };
const paneer = { name: "paneer", qty: 400, unit: "g", allergens: ["dairy" as const] };
const yogurt = (qty: number) => ({ name: "yogurt", qty, unit: "cups", allergens: ["dairy" as const] });
const peanuts = { name: "peanuts", qty: 0.5, unit: "cup", allergens: ["peanut" as const] };
const pav = { name: "pav buns", qty: 12, allergens: ["gluten" as const] };

export const SEED_RECIPES: Recipe[] = [
  // ---- Punjabi and North Indian ----
  r({
    id: "chana-masala", name: "Chana masala and rice", cuisine: "Punjabi", mainIngredient: "chickpeas",
    prepMin: 10, cookMin: 30, difficulty: "easy", tags: ["filling", "spicy"], contains: [],
    advancePrep: "If using dried chickpeas, soak them overnight.",
    ingredients: [
      { name: "chickpeas", qty: 2, unit: "cans" }, onion(2), tomatoes(3), ginger, { name: "garlic", qty: 4, unit: "cloves" },
      { name: "chana masala spice", qty: 2, unit: "tbsp" }, cilantro, { name: "cooking oil", qty: 2, unit: "tbsp" }, rice,
    ],
    steps: ["Cook rice.", "Sauté onion, ginger and garlic.", "Add tomatoes and spices; cook down.", "Add chickpeas and simmer 15 minutes.", "Finish with cilantro."],
  }),
  r({
    id: "dal-tadka", name: "Dal tadka and rice", cuisine: "North Indian", mainIngredient: "toor dal",
    prepMin: 5, cookMin: 25, difficulty: "easy", tags: ["light", "quick"], contains: [],
    ingredients: [
      { name: "toor dal", qty: 1.5, unit: "cups" }, onion(1), tomatoes(2), { name: "garlic", qty: 4, unit: "cloves" },
      { name: "cumin seeds", qty: 1, unit: "tsp" }, { name: "turmeric", qty: 0.5, unit: "tsp" }, rice,
    ],
    steps: ["Pressure-cook dal with turmeric.", "Cook rice.", "Temper cumin, garlic, onion and tomato; pour over dal."],
  }),
  r({
    id: "palak-paneer", name: "Palak paneer and roti", cuisine: "Punjabi", mainIngredient: "paneer",
    prepMin: 15, cookMin: 25, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    ingredients: [
      { name: "spinach", qty: 2, unit: "bunches" }, paneer, onion(1), { name: "cream", qty: 0.25, unit: "cup", allergens: ["dairy"] },
      { name: "garam masala", qty: 1, unit: "tsp" }, { name: "garlic", qty: 3, unit: "cloves" }, roti,
    ],
    steps: ["Blanch and purée spinach.", "Sauté onion and garlic.", "Add purée, spices and cream.", "Add paneer cubes; simmer 5 minutes.", "Make roti."],
  }),
  r({
    id: "paneer-butter-masala", name: "Paneer butter masala and naan", cuisine: "Punjabi", mainIngredient: "paneer",
    prepMin: 15, cookMin: 30, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    ingredients: [
      paneer, tomatoes(5), onion(1), { name: "cashews", qty: 0.25, unit: "cup", allergens: ["tree-nut"] },
      { name: "butter", qty: 3, unit: "tbsp", allergens: ["dairy"] }, { name: "cream", qty: 0.25, unit: "cup", allergens: ["dairy"] },
      { name: "kasuri methi", qty: 1, unit: "tbsp" }, ginger, { name: "naan", qty: 10, allergens: ["gluten", "dairy"] },
    ],
    steps: ["Cook tomatoes, onion, cashews and ginger; blend smooth.", "Simmer the sauce in butter with spices.", "Add cream, kasuri methi and paneer.", "Warm the naan."],
  }),
  r({
    id: "rajma-chawal", name: "Rajma chawal", cuisine: "Punjabi", mainIngredient: "kidney beans",
    prepMin: 10, cookMin: 40, difficulty: "easy", tags: ["filling"], contains: [],
    advancePrep: "Soak the kidney beans overnight.",
    ingredients: [{ name: "kidney beans", qty: 1.5, unit: "cups" }, onion(2), tomatoes(3), ginger, { name: "garam masala", qty: 1, unit: "tsp" }, rice],
    steps: ["Pressure-cook soaked beans.", "Make onion-tomato masala.", "Simmer beans in masala 15 minutes.", "Serve with rice."],
  }),
  r({
    id: "aloo-gobi", name: "Aloo gobi and roti", cuisine: "North Indian", mainIngredient: "cauliflower",
    prepMin: 10, cookMin: 25, difficulty: "easy", tags: ["light"], contains: [],
    ingredients: [{ name: "cauliflower", qty: 1, unit: "head" }, { name: "potatoes", qty: 3 }, onion(1), { name: "turmeric", qty: 0.5, unit: "tsp" }, cilantro, roti],
    steps: ["Temper cumin.", "Add onion, potatoes and cauliflower with spices.", "Cover and cook until tender.", "Make roti."],
  }),
  r({
    id: "bhindi-masala", name: "Bhindi masala and roti", cuisine: "North Indian", mainIngredient: "okra",
    prepMin: 15, cookMin: 20, difficulty: "easy", tags: ["light"], contains: [],
    ingredients: [{ name: "okra", qty: 500, unit: "g" }, onion(2), tomatoes(1), { name: "amchur", qty: 1, unit: "tsp" }, roti],
    steps: ["Wash and dry okra fully, then slice.", "Fry okra until no longer sticky.", "Add onion, tomato and spices; cook 5 minutes.", "Make roti."],
  }),
  r({
    id: "baingan-bharta", name: "Baingan bharta and roti", cuisine: "Punjabi", mainIngredient: "eggplant",
    prepMin: 10, cookMin: 30, difficulty: "easy", tags: ["spicy"], contains: [],
    ingredients: [{ name: "eggplant", qty: 2, unit: "large" }, onion(2), tomatoes(2), greenChilies, cilantro, roti],
    steps: ["Roast eggplants over a flame until soft; peel and mash.", "Sauté onion, chilies and tomatoes.", "Add eggplant; cook 10 minutes.", "Make roti."],
  }),
  r({
    id: "kadhi-pakora", name: "Kadhi pakora and rice", cuisine: "Punjabi", mainIngredient: "yogurt",
    prepMin: 15, cookMin: 35, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    ingredients: [yogurt(2), { name: "besan", qty: 1.5, unit: "cups" }, onion(2), { name: "fenugreek seeds", qty: 0.5, unit: "tsp" }, rice],
    steps: ["Whisk yogurt, besan and water; simmer 25 minutes.", "Make onion pakoras from besan batter.", "Temper spices into the kadhi; add pakoras.", "Serve with rice."],
  }),
  r({
    id: "aloo-paratha", name: "Aloo paratha with yogurt", cuisine: "Punjabi", mainIngredient: "potatoes",
    prepMin: 20, cookMin: 25, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    ingredients: [{ name: "potatoes", qty: 5 }, roti, greenChilies, cilantro, ghee, yogurt(1.5), { name: "pickle", qty: 1, unit: "jar" }],
    steps: ["Boil and mash potatoes with chilies, cilantro and spices.", "Stuff into atta dough and roll out.", "Cook on a tawa with ghee.", "Serve with yogurt and pickle."],
  }),
  r({
    id: "matar-mushroom", name: "Matar mushroom and roti", cuisine: "North Indian", mainIngredient: "mushrooms",
    prepMin: 10, cookMin: 25, difficulty: "easy", tags: ["quick"], contains: [],
    ingredients: [{ name: "mushrooms", qty: 400, unit: "g" }, { name: "green peas", qty: 1.5, unit: "cups" }, onion(2), tomatoes(2), ginger, roti],
    steps: ["Make onion-tomato masala.", "Add mushrooms and peas.", "Simmer 10 minutes.", "Make roti."],
  }),
  r({
    id: "veg-biryani", name: "Vegetable biryani and raita", cuisine: "Hyderabadi", mainIngredient: "rice",
    prepMin: 20, cookMin: 40, difficulty: "medium", tags: ["filling", "spicy"], contains: ["dairy"],
    ingredients: [
      rice, { name: "mixed vegetables", qty: 4, unit: "cups" }, yogurt(1.5), onion(3),
      { name: "biryani masala", qty: 2, unit: "tbsp" }, { name: "mint", qty: 1, unit: "bunch" }, { name: "cucumber", qty: 1 },
    ],
    steps: ["Par-cook rice.", "Fry onions; cook vegetables in spiced yogurt.", "Layer rice and vegetables; steam 20 minutes.", "Mix yogurt, cucumber and mint for raita."],
  }),

  // ---- Gujarati ----
  r({
    id: "khichdi-kadhi", name: "Khichdi and Gujarati kadhi", cuisine: "Gujarati", mainIngredient: "moong dal",
    prepMin: 5, cookMin: 25, difficulty: "easy", tags: ["light", "quick"], contains: ["dairy"],
    ingredients: [{ name: "moong dal", qty: 1, unit: "cup" }, rice, yogurt(2), { name: "besan", qty: 3, unit: "tbsp" }, ghee, curryLeaves, { name: "papad", qty: 5 }],
    steps: ["Pressure-cook rice and moong dal together.", "Whisk yogurt and besan; simmer with a little sugar.", "Temper ghee, cumin and curry leaves into the kadhi.", "Roast papad."],
  }),
  r({
    id: "sev-tameta", name: "Sev tameta nu shaak and roti", cuisine: "Gujarati", mainIngredient: "tomatoes",
    prepMin: 5, cookMin: 20, difficulty: "easy", tags: ["quick", "spicy"], contains: [],
    ingredients: [tomatoes(6), onion(1), { name: "sev", qty: 1, unit: "cup" }, { name: "jaggery", qty: 1, unit: "tbsp" }, cilantro, roti],
    steps: ["Temper mustard seeds and hing.", "Cook tomatoes with spices and jaggery until saucy.", "Top with sev just before serving.", "Make roti."],
  }),
  r({
    id: "thepla", name: "Methi thepla with yogurt", cuisine: "Gujarati", mainIngredient: "fenugreek",
    prepMin: 20, cookMin: 20, difficulty: "medium", tags: ["light"], contains: ["dairy"],
    ingredients: [{ name: "fenugreek leaves", qty: 2, unit: "bunches" }, roti, { name: "besan", qty: 0.25, unit: "cup" }, yogurt(1.5), { name: "pickle", qty: 1, unit: "jar" }],
    steps: ["Knead atta, besan, chopped methi, spices and a little yogurt.", "Roll thin and cook on a tawa with oil.", "Serve with yogurt and pickle."],
  }),
  r({
    id: "handvo", name: "Handvo", cuisine: "Gujarati", mainIngredient: "bottle gourd",
    prepMin: 15, cookMin: 40, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    advancePrep: "Soak rice and dals for 4 hours, grind and ferment overnight (or use handvo flour).",
    ingredients: [{ name: "handvo flour", qty: 2, unit: "cups" }, { name: "bottle gourd", qty: 1 }, yogurt(1), { name: "sesame seeds", qty: 1, unit: "tbsp", allergens: ["sesame"] }, { name: "green chutney", qty: 1, unit: "cup" }],
    steps: ["Mix flour, yogurt, grated gourd and spices into a batter.", "Temper mustard and sesame; add batter.", "Cook covered on low until crisp underneath, then flip.", "Serve with green chutney."],
  }),

  // ---- South Indian ----
  r({
    id: "masala-dosa", name: "Masala dosa with sambar", cuisine: "South Indian", mainIngredient: "dosa batter",
    prepMin: 15, cookMin: 30, difficulty: "medium", tags: ["filling"], contains: [],
    advancePrep: "Buy dosa batter, or soak, grind and ferment your own overnight.",
    ingredients: [{ name: "dosa batter", qty: 1, unit: "quart" }, { name: "potatoes", qty: 5 }, onion(2), curryLeaves, { name: "toor dal", qty: 0.75, unit: "cup" }, { name: "sambar powder", qty: 2, unit: "tbsp" }, { name: "coconut chutney", qty: 1, unit: "cup" }],
    steps: ["Make potato masala with onion, mustard seeds and curry leaves.", "Make a quick sambar with dal and sambar powder.", "Spread dosas thin on a hot tawa; fill with masala.", "Serve with sambar and chutney."],
  }),
  r({
    id: "sambar-rice", name: "Sambar rice and poriyal", cuisine: "South Indian", mainIngredient: "mixed vegetables",
    prepMin: 15, cookMin: 30, difficulty: "easy", tags: ["light", "spicy"], contains: [],
    ingredients: [{ name: "toor dal", qty: 1, unit: "cup" }, { name: "mixed vegetables", qty: 3, unit: "cups" }, { name: "tamarind", qty: 1, unit: "tbsp" }, { name: "sambar powder", qty: 2, unit: "tbsp" }, curryLeaves, { name: "cabbage", qty: 0.5, unit: "head" }, rice],
    steps: ["Pressure-cook dal.", "Boil vegetables with tamarind and sambar powder; add dal.", "Stir-fry shredded cabbage with mustard seeds for poriyal.", "Serve with rice."],
  }),
  r({
    id: "lemon-rice", name: "Lemon rice with peanuts", cuisine: "South Indian", mainIngredient: "lemon",
    prepMin: 5, cookMin: 15, difficulty: "easy", tags: ["light", "quick"], contains: [],
    ingredients: [rice, { name: "lemons", qty: 2 }, peanuts, curryLeaves, { name: "chana dal", qty: 1, unit: "tbsp" }, greenChilies],
    steps: ["Cook rice and let it cool a little.", "Temper mustard seeds, chana dal, peanuts, chilies and curry leaves.", "Toss rice with the tempering, turmeric and lemon juice."],
  }),
  r({
    id: "upma", name: "Vegetable upma", cuisine: "South Indian", mainIngredient: "semolina",
    prepMin: 5, cookMin: 15, difficulty: "easy", tags: ["light", "quick"], contains: [],
    ingredients: [{ name: "semolina", qty: 1.5, unit: "cups", allergens: ["gluten"] }, onion(1), { name: "mixed vegetables", qty: 1, unit: "cup" }, curryLeaves, greenChilies, { name: "cashews", qty: 2, unit: "tbsp", allergens: ["tree-nut"] }],
    steps: ["Roast semolina until fragrant.", "Temper mustard seeds, cashews, curry leaves and chilies; add onion and vegetables.", "Add hot water and salt; stir in semolina until thick."],
  }),

  // ---- Maharashtrian and street food ----
  r({
    id: "pav-bhaji", name: "Pav bhaji", cuisine: "Mumbai street food", mainIngredient: "mixed vegetables",
    prepMin: 15, cookMin: 30, difficulty: "easy", tags: ["filling", "spicy"], contains: ["dairy"],
    ingredients: [{ name: "potatoes", qty: 4 }, { name: "cauliflower", qty: 0.5, unit: "head" }, { name: "green peas", qty: 1, unit: "cup" }, { name: "bell pepper", qty: 1 }, onion(2), tomatoes(4), { name: "pav bhaji masala", qty: 3, unit: "tbsp" }, { name: "butter", qty: 4, unit: "tbsp", allergens: ["dairy"] }, pav, { name: "lemons", qty: 1 }],
    steps: ["Boil and mash the vegetables.", "Cook onion, pepper and tomatoes in butter with pav bhaji masala.", "Add mash and simmer, mashing well.", "Toast pav in butter; serve with onion and lemon."],
  }),
  r({
    id: "poha", name: "Kanda poha", cuisine: "Maharashtrian", mainIngredient: "flattened rice",
    prepMin: 10, cookMin: 15, difficulty: "easy", tags: ["light", "quick"], contains: [],
    ingredients: [{ name: "thick poha", qty: 3, unit: "cups" }, onion(2), peanuts, curryLeaves, greenChilies, { name: "lemons", qty: 1 }, cilantro],
    steps: ["Rinse poha and let it soften.", "Temper mustard seeds, peanuts, curry leaves and chilies; add onion.", "Add poha, turmeric, salt and a pinch of sugar; steam 3 minutes.", "Finish with lemon and cilantro."],
  }),
  r({
    id: "misal-pav", name: "Misal pav", cuisine: "Maharashtrian", mainIngredient: "sprouts",
    prepMin: 15, cookMin: 30, difficulty: "medium", tags: ["spicy", "filling"], contains: [],
    advancePrep: "Sprout the moth beans for 1–2 days, or buy sprouts.",
    ingredients: [{ name: "moth bean sprouts", qty: 3, unit: "cups" }, onion(2), tomatoes(2), { name: "misal masala", qty: 2, unit: "tbsp" }, { name: "farsan", qty: 2, unit: "cups" }, pav, { name: "lemons", qty: 1 }],
    steps: ["Cook sprouts until just tender.", "Make a spicy onion-tomato gravy with misal masala.", "Add sprouts and simmer.", "Serve topped with farsan and onion, with pav."],
  }),
  r({
    id: "vada-pav", name: "Vada pav", cuisine: "Mumbai street food", mainIngredient: "potatoes",
    prepMin: 20, cookMin: 25, difficulty: "medium", tags: ["spicy"], contains: [],
    ingredients: [{ name: "potatoes", qty: 6 }, { name: "besan", qty: 1.5, unit: "cups" }, greenChilies, curryLeaves, pav, { name: "green chutney", qty: 1, unit: "cup" }, { name: "garlic chutney", qty: 0.5, unit: "cup" }],
    steps: ["Make spiced potato filling and shape into balls.", "Dip in besan batter and deep-fry.", "Fill pav with chutneys and a vada."],
  }),

  r({
    id: "egg-bhurji", name: "Egg bhurji with pav", cuisine: "Mumbai street food", mainIngredient: "eggs",
    prepMin: 10, cookMin: 15, difficulty: "easy", tags: ["quick", "spicy"], contains: ["egg", "dairy"],
    ingredients: [{ name: "eggs", qty: 10, allergens: ["egg"] }, onion(2), tomatoes(2), greenChilies, { name: "pav bhaji masala", qty: 1, unit: "tbsp" }, { name: "butter", qty: 3, unit: "tbsp", allergens: ["dairy"] }, cilantro, pav],
    steps: ["Melt butter; fry onion and green chilies until soft.", "Add tomatoes, turmeric, chili powder, pav bhaji masala and salt; cook until mushy.", "Pour in beaten eggs and scramble on low heat until just set.", "Finish with cilantro; serve with buttered, toasted pav."],
  }),

  // ---- Indo-Chinese ----
  r({
    id: "hakka-noodles", name: "Veg hakka noodles", cuisine: "Indo-Chinese", mainIngredient: "noodles",
    prepMin: 15, cookMin: 15, difficulty: "easy", tags: ["quick"], contains: [],
    ingredients: [{ name: "hakka noodles", qty: 400, unit: "g", allergens: ["gluten"] }, { name: "cabbage", qty: 0.5, unit: "head" }, { name: "bell pepper", qty: 2 }, { name: "carrots", qty: 2 }, { name: "spring onions", qty: 1, unit: "bunch" }, { name: "soy sauce", qty: 3, unit: "tbsp", allergens: ["soy", "gluten"] }, { name: "chili sauce", qty: 2, unit: "tbsp" }],
    steps: ["Boil noodles and rinse in cold water.", "Stir-fry vegetables on high heat.", "Toss in noodles with soy and chili sauce."],
  }),
  r({
    id: "veg-manchurian", name: "Veg manchurian and fried rice", cuisine: "Indo-Chinese", mainIngredient: "cabbage",
    prepMin: 20, cookMin: 30, difficulty: "medium", tags: ["spicy", "filling"], contains: [],
    ingredients: [{ name: "cabbage", qty: 0.5, unit: "head" }, { name: "carrots", qty: 2 }, { name: "all-purpose flour", qty: 0.5, unit: "cup", allergens: ["gluten"] }, { name: "cornstarch", qty: 0.25, unit: "cup" }, { name: "soy sauce", qty: 3, unit: "tbsp", allergens: ["soy", "gluten"] }, { name: "spring onions", qty: 1, unit: "bunch" }, rice],
    steps: ["Cook rice and spread to cool.", "Bind grated cabbage and carrot with flour; fry into balls.", "Make a soy-garlic-chili sauce; add the balls.", "Stir-fry rice with spring onion and soy."],
  }),
  r({
    id: "chilli-paneer", name: "Chilli paneer and fried rice", cuisine: "Indo-Chinese", mainIngredient: "paneer",
    prepMin: 15, cookMin: 20, difficulty: "easy", tags: ["spicy"], contains: ["dairy"],
    ingredients: [paneer, { name: "bell pepper", qty: 2 }, onion(1), { name: "cornstarch", qty: 3, unit: "tbsp" }, { name: "soy sauce", qty: 3, unit: "tbsp", allergens: ["soy", "gluten"] }, { name: "chili sauce", qty: 2, unit: "tbsp" }, { name: "spring onions", qty: 1, unit: "bunch" }, rice],
    steps: ["Cook rice.", "Coat paneer in cornstarch and pan-fry.", "Stir-fry onion and pepper; add sauces and paneer.", "Stir-fry rice with spring onion and soy."],
  }),
];

/** A small picture for each starter dish (also used for dishes saved before emojis existed). */
export const DISH_EMOJI: Record<string, string> = {
  "chana-masala": "🧆", "dal-tadka": "🍲", "palak-paneer": "🥬", "paneer-butter-masala": "🧈",
  "rajma-chawal": "🫘", "aloo-gobi": "🥔", "bhindi-masala": "🥗", "baingan-bharta": "🍆",
  "kadhi-pakora": "🥛", "aloo-paratha": "🫓", "matar-mushroom": "🍄", "veg-biryani": "🍛",
  "khichdi-kadhi": "🥘", "sev-tameta": "🍅", "thepla": "🌿", "handvo": "🥮",
  "masala-dosa": "🥞", "sambar-rice": "🥣", "lemon-rice": "🍋", "upma": "🍚",
  "pav-bhaji": "🍞", "poha": "🥜", "misal-pav": "🌶️", "vada-pav": "🍔", "egg-bhurji": "🍳",
  "hakka-noodles": "🍜", "veg-manchurian": "🥡", "chilli-paneer": "🥢",
};

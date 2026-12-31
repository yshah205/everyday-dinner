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
  diet: "vegetarian",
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

  // ---- The family's own favourites (added from their list) ----
  r({
    id: "pani-puri", name: "Pani puri", cuisine: "Chaat", mainIngredient: "puris",
    prepMin: 25, cookMin: 15, difficulty: "easy", tags: ["light", "spicy"], contains: [],
    advancePrep: "Buy ready puris; boil the potatoes and chickpeas ahead if you like.",
    ingredients: [{ name: "pani puri shells", qty: 60, allergens: ["gluten"] }, { name: "potatoes", qty: 4 }, { name: "chickpeas", qty: 1, unit: "cans" }, { name: "mint", qty: 1, unit: "bunch" }, cilantro, greenChilies, { name: "pani puri masala", qty: 2, unit: "tbsp" }, { name: "tamarind chutney", qty: 1, unit: "cup" }, { name: "lemons", qty: 2 }],
    steps: ["Blend mint, cilantro, green chilies, pani puri masala, lemon and cold water into the pani; chill it.", "Mash boiled potatoes with chickpeas, salt and a little masala.", "Crack a hole in each puri, fill with potato, a little tamarind chutney, then the pani.", "Eat straight away."],
  }),
  r({
    id: "paneer-paratha", name: "Paneer paratha with yogurt", cuisine: "Punjabi", mainIngredient: "paneer",
    prepMin: 20, cookMin: 25, difficulty: "easy", tags: ["filling"], contains: ["dairy"],
    ingredients: [roti, paneer, onion(1), greenChilies, cilantro, { name: "garam masala", qty: 1, unit: "tsp" }, { name: "ghee", qty: 4, unit: "tbsp", allergens: ["dairy"] }, yogurt(2)],
    steps: ["Knead a soft atta dough and rest it 10 minutes.", "Grate paneer; mix with finely chopped onion, chilies, cilantro, garam masala and salt.", "Stuff each ball of dough with the filling and roll out gently.", "Cook on a hot tawa with ghee until golden on both sides; serve with yogurt."],
  }),
  r({
    id: "veg-lasagna", name: "Vegetable lasagna", cuisine: "Italian", mainIngredient: "pasta",
    prepMin: 25, cookMin: 45, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    ingredients: [{ name: "lasagna sheets", qty: 300, unit: "g", allergens: ["gluten"] }, { name: "marinara sauce", qty: 3, unit: "cups" }, { name: "ricotta", qty: 1.5, unit: "cups", allergens: ["dairy"] }, { name: "mozzarella", qty: 300, unit: "g", allergens: ["dairy"] }, { name: "spinach", qty: 1, unit: "bunches" }, { name: "zucchini", qty: 2 }, { name: "mushrooms", qty: 200, unit: "g" }, { name: "parmesan", qty: 50, unit: "g", allergens: ["dairy"] }],
    steps: ["Sauté zucchini, mushrooms and spinach with garlic and salt.", "Mix ricotta with half the parmesan.", "Layer sauce, sheets, ricotta, vegetables and mozzarella; repeat, ending with sauce and cheese.", "Cover and bake at 375°F for 30 minutes, then uncovered 15 minutes; rest 10 minutes before cutting."],
  }),
  r({
    id: "white-pasta", name: "White sauce pasta", cuisine: "Italian", mainIngredient: "pasta",
    prepMin: 10, cookMin: 20, difficulty: "easy", tags: ["quick", "filling"], contains: ["dairy"],
    ingredients: [{ name: "pasta", qty: 450, unit: "g", allergens: ["gluten"] }, { name: "butter", qty: 3, unit: "tbsp", allergens: ["dairy"] }, { name: "all-purpose flour", qty: 3, unit: "tbsp", allergens: ["gluten"] }, { name: "milk", qty: 3, unit: "cups", allergens: ["dairy"] }, { name: "parmesan", qty: 50, unit: "g", allergens: ["dairy"] }, { name: "bell pepper", qty: 1 }, { name: "mushrooms", qty: 200, unit: "g" }, { name: "corn", qty: 1, unit: "cups" }, { name: "garlic", qty: 4, unit: "cloves" }],
    steps: ["Boil the pasta in salted water until just done.", "Melt butter, cook garlic, stir in flour for a minute, then whisk in milk until smooth and thick.", "Add the vegetables, parmesan, salt, pepper and chili flakes.", "Toss in the pasta, loosening with a little pasta water."],
  }),
  r({
    id: "red-pasta", name: "Red sauce pasta", cuisine: "Italian", mainIngredient: "pasta",
    prepMin: 10, cookMin: 20, difficulty: "easy", tags: ["quick", "spicy"], contains: ["dairy"],
    ingredients: [{ name: "pasta", qty: 450, unit: "g", allergens: ["gluten"] }, { name: "marinara sauce", qty: 3, unit: "cups" }, onion(1), { name: "bell pepper", qty: 1 }, { name: "garlic", qty: 4, unit: "cloves" }, { name: "cooking oil", qty: 2, unit: "tbsp" }, { name: "parmesan", qty: 40, unit: "g", allergens: ["dairy"] }],
    steps: ["Boil the pasta in salted water until just done.", "Fry garlic, onion and pepper in oil; add chili flakes and oregano.", "Pour in the sauce and simmer 5 minutes.", "Toss in the pasta; finish with parmesan."],
  }),
  r({
    id: "enchiladas", name: "Bean and cheese enchiladas", cuisine: "Mexican", mainIngredient: "black beans",
    prepMin: 20, cookMin: 25, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    ingredients: [{ name: "flour tortillas", qty: 10, allergens: ["gluten"] }, { name: "black beans", qty: 2, unit: "cans" }, { name: "corn", qty: 1, unit: "cups" }, onion(1), { name: "bell pepper", qty: 1 }, { name: "enchilada sauce", qty: 2, unit: "cups" }, { name: "cheddar", qty: 200, unit: "g", allergens: ["dairy"] }, { name: "sour cream", qty: 0.5, unit: "cup", allergens: ["dairy"] }],
    steps: ["Cook onion and pepper; add beans, corn, cumin and salt.", "Fill each tortilla with beans and a little cheese; roll and lay seam-down in a dish.", "Pour the sauce over, top with the rest of the cheese.", "Bake at 375°F for 20 minutes; serve with sour cream."],
  }),
  r({
    id: "crunchwrap", name: "Veg crunchwrap", cuisine: "Mexican", mainIngredient: "tortillas",
    prepMin: 20, cookMin: 15, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    ingredients: [{ name: "flour tortillas", qty: 5, allergens: ["gluten"] }, { name: "tostada shells", qty: 5 }, { name: "black beans", qty: 1, unit: "cans" }, { name: "taco seasoning", qty: 2, unit: "tbsp" }, { name: "cheddar", qty: 150, unit: "g", allergens: ["dairy"] }, { name: "sour cream", qty: 0.5, unit: "cup", allergens: ["dairy"] }, { name: "iceberg lettuce", qty: 0.5, unit: "head" }, tomatoes(2), { name: "cooking oil", qty: 2, unit: "tbsp" }],
    steps: ["Warm the beans with taco seasoning.", "In the middle of a large tortilla, layer beans, cheese, a tostada, sour cream, lettuce and tomato.", "Fold the edges in to close it up.", "Toast seam-side down in a little oil until crisp; flip and toast the other side."],
  }),
  r({
    id: "quesadilla", name: "Cheese and veggie quesadillas", cuisine: "Mexican", mainIngredient: "cheese",
    prepMin: 10, cookMin: 15, difficulty: "easy", tags: ["quick"], contains: ["dairy"],
    ingredients: [{ name: "flour tortillas", qty: 10, allergens: ["gluten"] }, { name: "cheddar", qty: 250, unit: "g", allergens: ["dairy"] }, { name: "bell pepper", qty: 2 }, onion(1), { name: "corn", qty: 1, unit: "cups" }, { name: "salsa", qty: 1, unit: "cup" }, { name: "butter", qty: 2, unit: "tbsp", allergens: ["dairy"] }],
    steps: ["Sauté peppers, onion and corn with salt and chili.", "Fill half of each tortilla with cheese and vegetables; fold over.", "Toast in a buttered pan until golden and the cheese melts.", "Cut into wedges; serve with salsa."],
  }),
  r({
    id: "paneer-tacos", name: "Paneer tacos", cuisine: "Mexican", mainIngredient: "paneer",
    prepMin: 15, cookMin: 15, difficulty: "easy", tags: ["quick", "spicy"], contains: ["dairy"],
    ingredients: [{ name: "taco shells", qty: 15 }, paneer, { name: "taco seasoning", qty: 2, unit: "tbsp" }, { name: "iceberg lettuce", qty: 0.5, unit: "head" }, tomatoes(2), onion(1), { name: "sour cream", qty: 0.5, unit: "cup", allergens: ["dairy"] }, { name: "salsa", qty: 1, unit: "cup" }, { name: "cooking oil", qty: 2, unit: "tbsp" }],
    steps: ["Cube paneer and toss with taco seasoning.", "Fry until golden at the edges.", "Warm the taco shells.", "Fill with paneer, lettuce, tomato, onion, salsa and sour cream."],
  }),
  r({
    id: "burrito-bowl", name: "Chipotle burrito bowl", cuisine: "Mexican", mainIngredient: "black beans",
    prepMin: 15, cookMin: 25, difficulty: "easy", tags: ["filling"], contains: ["dairy"],
    ingredients: [rice, { name: "black beans", qty: 2, unit: "cans" }, { name: "corn", qty: 1, unit: "cups" }, { name: "chipotle in adobo", qty: 1, unit: "tbsp" }, { name: "bell pepper", qty: 2 }, onion(1), { name: "iceberg lettuce", qty: 0.5, unit: "head" }, { name: "salsa", qty: 1, unit: "cup" }, { name: "sour cream", qty: 0.5, unit: "cup", allergens: ["dairy"] }, { name: "cheddar", qty: 100, unit: "g", allergens: ["dairy"] }, { name: "limes", qty: 2 }, cilantro, { name: "cooking oil", qty: 2, unit: "tbsp" }],
    steps: ["Cook rice; stir in lime juice and chopped cilantro.", "Warm the beans with chopped chipotle in adobo and cumin.", "Fry sliced peppers and onion until charred at the edges.", "Build bowls: rice, beans, peppers, corn, lettuce, salsa, cheese and sour cream."],
  }),
  r({
    id: "mexican-bhel", name: "Mexican bhel", cuisine: "Chaat", mainIngredient: "tortilla chips",
    prepMin: 15, cookMin: 0, difficulty: "easy", tags: ["light", "quick"], contains: ["dairy"],
    ingredients: [{ name: "tortilla chips", qty: 250, unit: "g" }, { name: "black beans", qty: 1, unit: "cans" }, { name: "corn", qty: 1, unit: "cups" }, onion(1), tomatoes(2), { name: "bell pepper", qty: 1 }, { name: "salsa", qty: 1, unit: "cup" }, { name: "cheddar", qty: 100, unit: "g", allergens: ["dairy"] }, { name: "limes", qty: 2 }, cilantro],
    steps: ["Rinse the beans; chop onion, tomato and pepper small.", "Mix beans, corn and vegetables with salsa, lime, salt and chili powder.", "Just before eating, toss with lightly crushed chips.", "Top with grated cheese and cilantro."],
  }),
  r({
    id: "uttapam", name: "Onion tomato uttapam", cuisine: "South Indian", mainIngredient: "dosa batter",
    prepMin: 10, cookMin: 25, difficulty: "easy", tags: ["filling"], contains: [],
    advancePrep: "Buy dosa batter, or soak, grind and ferment your own overnight.",
    ingredients: [{ name: "dosa batter", qty: 1, unit: "quart" }, onion(2), tomatoes(2), greenChilies, cilantro, { name: "coconut chutney", qty: 1, unit: "cup" }, { name: "cooking oil", qty: 3, unit: "tbsp" }],
    steps: ["Chop onion, tomato, chilies and cilantro finely.", "Pour a thick round of batter on a hot tawa.", "Press the toppings on top; drizzle oil around the edge.", "Flip once the bottom is golden; serve with chutney."],
  }),
  r({
    id: "medu-vada", name: "Medu vada with sambar", cuisine: "South Indian", mainIngredient: "urad dal",
    prepMin: 20, cookMin: 30, difficulty: "medium", tags: ["filling"], contains: [],
    advancePrep: "Soak the urad dal for about 4 hours.",
    ingredients: [{ name: "urad dal", qty: 1.5, unit: "cups" }, greenChilies, curryLeaves, ginger, { name: "cooking oil", qty: 6, unit: "tbsp" }, { name: "toor dal", qty: 0.75, unit: "cup" }, { name: "sambar powder", qty: 2, unit: "tbsp" }, { name: "mixed vegetables", qty: 2, unit: "cups" }, { name: "coconut chutney", qty: 1, unit: "cup" }],
    steps: ["Grind the soaked urad dal with very little water to a fluffy batter; add chilies, ginger and curry leaves.", "With wet hands, shape rings and deep-fry until golden.", "Make sambar: cook toor dal, add vegetables and sambar powder, simmer.", "Serve vadas with sambar and coconut chutney."],
  }),
  r({
    id: "white-dhokla", name: "White dhokla", cuisine: "Gujarati", mainIngredient: "semolina",
    prepMin: 15, cookMin: 20, difficulty: "easy", tags: ["light"], contains: ["dairy"],
    ingredients: [{ name: "semolina", qty: 2, unit: "cups", allergens: ["gluten"] }, yogurt(1), { name: "fruit salt", qty: 1, unit: "tsp" }, greenChilies, ginger, { name: "cooking oil", qty: 2, unit: "tbsp" }, { name: "sesame seeds", qty: 1, unit: "tbsp", allergens: ["sesame"] }, curryLeaves, { name: "green chutney", qty: 0.5, unit: "cup" }],
    steps: ["Mix semolina, yogurt, ginger-chili paste, salt and water into a thick batter; rest 15 minutes.", "Stir in fruit salt and pour into a greased plate.", "Steam for 15 minutes until a knife comes out clean.", "Temper oil with mustard seeds, sesame and curry leaves; pour over, cut and serve with chutney."],
  }),
  r({
    id: "muthiya", name: "Dudhi methi muthiya", cuisine: "Gujarati", mainIngredient: "bottle gourd",
    prepMin: 20, cookMin: 30, difficulty: "medium", tags: ["light"], contains: ["dairy"],
    ingredients: [{ name: "bottle gourd", qty: 1 }, { name: "fenugreek leaves", qty: 1, unit: "bunches" }, { name: "atta", qty: 1.5, unit: "cups", allergens: ["gluten"] }, { name: "besan", qty: 1, unit: "cup" }, yogurt(0.5), { name: "sesame seeds", qty: 2, unit: "tbsp", allergens: ["sesame"] }, { name: "cooking oil", qty: 3, unit: "tbsp" }, greenChilies, ginger, { name: "turmeric", qty: 1, unit: "tsp" }],
    steps: ["Grate the dudhi and chop the methi; mix with atta, besan, yogurt, spices and a spoon of oil.", "Shape into logs and steam for 20 minutes.", "Cool a little and slice.", "Temper oil with mustard and sesame seeds; toss the slices until crisp at the edges."],
  }),
  r({
    id: "pudla", name: "Besan pudla", cuisine: "Gujarati", mainIngredient: "besan",
    prepMin: 10, cookMin: 20, difficulty: "easy", tags: ["quick", "light"], contains: ["dairy"],
    ingredients: [{ name: "besan", qty: 2, unit: "cups" }, onion(1), tomatoes(2), greenChilies, cilantro, { name: "turmeric", qty: 1, unit: "tsp" }, { name: "cooking oil", qty: 3, unit: "tbsp" }, { name: "green chutney", qty: 0.5, unit: "cup" }, yogurt(1)],
    steps: ["Whisk besan with water, turmeric, salt and ajwain into a smooth batter.", "Stir in chopped onion, tomato, chilies and cilantro.", "Spread thin on a hot oiled tawa; cook both sides until golden.", "Serve with green chutney and yogurt."],
  }),
  r({
    id: "paneer-tikka-masala", name: "Paneer tikka masala and naan", cuisine: "Punjabi", mainIngredient: "paneer",
    prepMin: 20, cookMin: 30, difficulty: "medium", tags: ["filling", "spicy"], contains: ["dairy"],
    ingredients: [paneer, yogurt(0.5), { name: "bell pepper", qty: 2 }, onion(2), tomatoes(4), { name: "cashews", qty: 2, unit: "tbsp", allergens: ["tree-nut"] }, { name: "cream", qty: 0.25, unit: "cup", allergens: ["dairy"] }, { name: "kasuri methi", qty: 1, unit: "tbsp" }, { name: "garam masala", qty: 2, unit: "tsp" }, { name: "butter", qty: 2, unit: "tbsp", allergens: ["dairy"] }, { name: "naan", qty: 5, allergens: ["gluten"] }],
    steps: ["Marinate paneer, pepper and onion chunks in spiced yogurt.", "Char them in a hot pan or under the grill.", "Cook onion, tomato and cashews in butter, blend smooth, and simmer with garam masala.", "Add the tikka, cream and kasuri methi; serve with naan."],
  }),
  r({
    id: "chole-bhature", name: "Chole bhature", cuisine: "Punjabi", mainIngredient: "chickpeas",
    prepMin: 20, cookMin: 40, difficulty: "medium", tags: ["filling", "spicy"], contains: ["dairy"],
    advancePrep: "Make the bhature dough a couple of hours ahead so it can rest.",
    ingredients: [{ name: "chickpeas", qty: 2, unit: "cans" }, onion(2), tomatoes(3), ginger, { name: "garlic", qty: 4, unit: "cloves" }, { name: "chana masala spice", qty: 2, unit: "tbsp" }, { name: "all-purpose flour", qty: 3, unit: "cups", allergens: ["gluten"] }, yogurt(0.5), { name: "cooking oil", qty: 8, unit: "tbsp" }],
    steps: ["Knead flour with yogurt, a little oil, salt and water into a soft dough; rest it.", "Cook onion, ginger, garlic and tomato with chana masala; add chickpeas and simmer until thick.", "Roll out the dough and deep-fry each bhatura until it puffs.", "Serve hot with the chole and sliced onion."],
  }),
  r({
    id: "dal-makhani", name: "Dal makhani and rice", cuisine: "Punjabi", mainIngredient: "whole urad dal",
    prepMin: 15, cookMin: 60, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    advancePrep: "Soak the dal and rajma in hot water for at least an hour (overnight is best).",
    ingredients: [{ name: "whole urad dal", qty: 1, unit: "cup" }, { name: "kidney beans", qty: 0.25, unit: "cups" }, tomatoes(3), ginger, { name: "garlic", qty: 4, unit: "cloves" }, { name: "butter", qty: 3, unit: "tbsp", allergens: ["dairy"] }, { name: "cream", qty: 0.25, unit: "cup", allergens: ["dairy"] }, { name: "garam masala", qty: 1, unit: "tsp" }, { name: "kasuri methi", qty: 1, unit: "tbsp" }, rice],
    steps: ["Pressure-cook the soaked dal and rajma until very soft.", "Cook ginger, garlic and puréed tomato in butter with spices.", "Add the dal and simmer on low, mashing a little, for 20–30 minutes.", "Finish with cream and kasuri methi; serve with rice."],
  }),
  r({
    id: "methi-matar-paneer", name: "Methi matar paneer and roti", cuisine: "North Indian", mainIngredient: "paneer",
    prepMin: 15, cookMin: 25, difficulty: "easy", tags: ["filling"], contains: ["dairy"],
    ingredients: [{ name: "fenugreek leaves", qty: 1, unit: "bunches" }, { name: "green peas", qty: 1, unit: "cup" }, { ...paneer, qty: 300 }, onion(2), tomatoes(2), { name: "cashews", qty: 2, unit: "tbsp", allergens: ["tree-nut"] }, { name: "cream", qty: 0.25, unit: "cup", allergens: ["dairy"] }, ginger, { name: "garam masala", qty: 1, unit: "tsp" }, { name: "cooking oil", qty: 2, unit: "tbsp" }, roti],
    steps: ["Blend onion, tomato and cashews into a smooth paste.", "Cook the paste with ginger and spices until the oil separates.", "Add chopped methi, peas and paneer; simmer 10 minutes.", "Finish with cream and garam masala; serve with roti."],
  }),
  r({
    id: "veg-puff", name: "Vegetable puffs", cuisine: "Bakery", mainIngredient: "puff pastry",
    prepMin: 20, cookMin: 30, difficulty: "medium", tags: ["filling"], contains: ["dairy"],
    advancePrep: "Thaw the puff pastry in the fridge.",
    ingredients: [{ name: "puff pastry sheets", qty: 2, allergens: ["gluten", "dairy"] }, { name: "potatoes", qty: 3 }, { name: "green peas", qty: 1, unit: "cup" }, onion(1), greenChilies, { name: "garam masala", qty: 1, unit: "tsp" }, { name: "cooking oil", qty: 1, unit: "tbsp" }],
    steps: ["Make a dry spiced filling of potato, peas, onion and chilies.", "Cut the pastry into squares and put filling in the middle.", "Fold into triangles or rectangles and press the edges shut.", "Bake at 400°F for 20–25 minutes until puffed and golden."],
  }),
  r({
    id: "bun-samosa", name: "Bun samosa", cuisine: "Chaat", mainIngredient: "samosas",
    prepMin: 10, cookMin: 15, difficulty: "easy", tags: ["quick", "spicy"], contains: [],
    advancePrep: "Buy samosas, or make them earlier.",
    ingredients: [{ name: "samosas", qty: 10, allergens: ["gluten"] }, pav, { name: "green chutney", qty: 0.5, unit: "cup" }, { name: "tamarind chutney", qty: 0.5, unit: "cup" }, onion(1), { name: "sev", qty: 0.5, unit: "cup" }],
    steps: ["Heat the samosas until crisp.", "Slit the buns and spread both chutneys inside.", "Press a samosa into each bun.", "Add sliced onion and a pinch of sev; toast lightly if you like."],
  }),
  r({
    id: "samosa-chaat", name: "Samosa chaat", cuisine: "Chaat", mainIngredient: "samosas",
    prepMin: 15, cookMin: 15, difficulty: "easy", tags: ["spicy"], contains: ["dairy"],
    advancePrep: "Buy samosas, or make them earlier.",
    ingredients: [{ name: "samosas", qty: 8, allergens: ["gluten"] }, { name: "chickpeas", qty: 1, unit: "cans" }, yogurt(1.5), { name: "tamarind chutney", qty: 0.5, unit: "cup" }, { name: "green chutney", qty: 0.5, unit: "cup" }, onion(1), { name: "sev", qty: 0.5, unit: "cup" }, cilantro],
    steps: ["Warm the chickpeas into a quick chole with chaat masala.", "Break a samosa into each bowl and spoon chole over it.", "Top with whisked yogurt, both chutneys and chopped onion.", "Finish with sev and cilantro."],
  }),
  r({
    id: "egg-curry", name: "Egg curry and rice", cuisine: "North Indian", mainIngredient: "eggs",
    prepMin: 15, cookMin: 25, difficulty: "easy", tags: ["filling", "spicy"], contains: ["egg"],
    ingredients: [{ name: "eggs", qty: 10, allergens: ["egg"] }, onion(2), tomatoes(3), ginger, { name: "garlic", qty: 4, unit: "cloves" }, { name: "garam masala", qty: 1, unit: "tsp" }, { name: "turmeric", qty: 1, unit: "tsp" }, { name: "cooking oil", qty: 3, unit: "tbsp" }, rice],
    steps: ["Hard-boil the eggs, peel, and make shallow cuts in them.", "Fry them lightly with turmeric and chili until golden.", "Cook onion, ginger, garlic and tomato into a thick masala; add water to make a gravy.", "Add the eggs, simmer 5 minutes, finish with garam masala; serve with rice."],
  }),
  r({
    id: "veg-pulao", name: "Vegetable pulao and raita", cuisine: "North Indian", mainIngredient: "rice",
    prepMin: 10, cookMin: 25, difficulty: "easy", tags: ["light"], contains: ["dairy"],
    ingredients: [rice, { name: "mixed vegetables", qty: 2, unit: "cups" }, { name: "green peas", qty: 1, unit: "cup" }, onion(1), ghee, { name: "cumin seeds", qty: 1, unit: "tsp" }, { name: "garam masala", qty: 1, unit: "tsp" }, yogurt(2), { name: "cucumber", qty: 1 }],
    steps: ["Rinse and soak the rice for 15 minutes.", "Fry cumin, whole spices and onion in ghee; add the vegetables.", "Add rice and water, cover, and cook until fluffy.", "Stir grated cucumber, salt and roasted cumin into yogurt for the raita."],
  }),

  // ---- More Gujarati and chaat favourites ----
  r({
    id: "methi-gota", name: "Methi na gota", cuisine: "Gujarati", mainIngredient: "besan",
    prepMin: 15, cookMin: 25, difficulty: "easy", tags: ["spicy"], contains: [],
    ingredients: [{ name: "besan", qty: 2, unit: "cups" }, { name: "fenugreek leaves", qty: 1, unit: "bunches" }, { name: "sugar", qty: 1, unit: "tbsp" }, greenChilies, ginger, { name: "lemons", qty: 1 }, { name: "cooking oil", qty: 6, unit: "tbsp" }, { name: "green chutney", qty: 1, unit: "cup" }],
    steps: ["Mix besan with chopped methi, ginger-chili paste, sugar, lemon, salt and a spoon of hot oil.", "Add water little by little to make a thick, dropping batter.", "Drop small balls into hot oil and fry until golden and crisp.", "Serve hot with green chutney (and fried chilies, if you like)."],
  }),
  r({
    id: "dal-vada", name: "Dal vada", cuisine: "Gujarati", mainIngredient: "moong dal",
    prepMin: 20, cookMin: 25, difficulty: "medium", tags: ["spicy"], contains: [],
    advancePrep: "Soak the moong dal for 3–4 hours.",
    ingredients: [{ name: "moong dal", qty: 1.5, unit: "cup" }, greenChilies, ginger, onion(1), { name: "cooking oil", qty: 6, unit: "tbsp" }, { name: "green chutney", qty: 0.5, unit: "cup" }],
    steps: ["Grind the soaked dal coarsely with chilies and ginger, using very little water.", "Stir in salt and a pinch of hing; beat the batter for a minute to make it light.", "Drop spoonfuls into hot oil and fry until crisp.", "Serve with sliced onion, fried chilies and chutney."],
  }),
  r({
    id: "bhel-puri", name: "Bhel puri", cuisine: "Chaat", mainIngredient: "puffed rice",
    prepMin: 15, cookMin: 0, difficulty: "easy", tags: ["light", "quick"], contains: [],
    ingredients: [{ name: "murmura", qty: 6, unit: "cups" }, { name: "sev", qty: 1, unit: "cup" }, { name: "potatoes", qty: 2 }, onion(1), tomatoes(1), { name: "green chutney", qty: 0.5, unit: "cup" }, { name: "tamarind chutney", qty: 0.5, unit: "cup" }, peanuts, cilantro],
    steps: ["Boil and cube the potatoes; chop onion, tomato and cilantro.", "Just before eating, toss murmura with the vegetables and peanuts.", "Add both chutneys, salt and chaat masala; mix quickly.", "Top with sev and serve at once so it stays crunchy."],
  }),
  r({
    id: "khasta-kachori", name: "Khasta kachori chaat", cuisine: "Chaat", mainIngredient: "moong dal",
    prepMin: 30, cookMin: 30, difficulty: "hard", tags: ["spicy"], contains: [],
    advancePrep: "Soak the moong dal for 2 hours.",
    ingredients: [{ name: "all-purpose flour", qty: 2, unit: "cups", allergens: ["gluten"] }, { name: "moong dal", qty: 0.5, unit: "cup" }, { name: "cooking oil", qty: 8, unit: "tbsp" }, { name: "tamarind chutney", qty: 0.5, unit: "cup" }, { name: "green chutney", qty: 0.5, unit: "cup" }, onion(1), { name: "sev", qty: 0.5, unit: "cup" }],
    steps: ["Rub oil into the flour, then knead a stiff dough; rest it.", "Grind the soaked dal coarsely and roast it with fennel, coriander, chili and hing for the filling.", "Fill balls of dough, flatten gently and fry on low heat until crisp and puffed.", "Crack open and top with chutneys, onion and sev."],
  }),
  r({
    id: "dahi-vada", name: "Dahi vada", cuisine: "Chaat", mainIngredient: "urad dal",
    prepMin: 25, cookMin: 25, difficulty: "medium", tags: ["light"], contains: ["dairy"],
    advancePrep: "Soak the urad dal for about 4 hours.",
    ingredients: [{ name: "urad dal", qty: 1, unit: "cups" }, yogurt(3), { name: "sugar", qty: 1, unit: "tbsp" }, { name: "tamarind chutney", qty: 0.5, unit: "cup" }, { name: "green chutney", qty: 0.5, unit: "cup" }, { name: "cumin seeds", qty: 1, unit: "tsp" }, { name: "cooking oil", qty: 6, unit: "tbsp" }],
    steps: ["Grind the soaked dal to a fluffy batter and fry small vadas until golden.", "Soak the hot vadas in warm salted water for 15 minutes, then squeeze gently.", "Whisk yogurt with sugar and salt; pour over the vadas.", "Top with both chutneys, roasted cumin and chili powder; chill before serving."],
  }),
  r({
    id: "khaman", name: "Khaman", cuisine: "Gujarati", mainIngredient: "besan",
    prepMin: 15, cookMin: 20, difficulty: "easy", tags: ["light"], contains: [],
    ingredients: [{ name: "besan", qty: 2, unit: "cups" }, { name: "sugar", qty: 2, unit: "tbsp" }, { name: "lemons", qty: 1 }, { name: "fruit salt", qty: 1, unit: "tsp" }, { name: "cooking oil", qty: 3, unit: "tbsp" }, greenChilies, curryLeaves, { name: "green chutney", qty: 0.5, unit: "cup" }],
    steps: ["Whisk besan with water, sugar, lemon juice, turmeric and salt into a smooth batter.", "Stir in fruit salt and pour straight into a greased tin.", "Steam 15–20 minutes until spongy.", "Temper oil with mustard seeds, chilies and curry leaves, add a little sugar water, pour over, and cut."],
  }),
  r({
    id: "sev-usal", name: "Sev usal with pav", cuisine: "Gujarati", mainIngredient: "dried white peas",
    prepMin: 15, cookMin: 40, difficulty: "medium", tags: ["spicy", "filling"], contains: [],
    advancePrep: "Soak the dried white peas (overnight is best, or at least 2 hours in hot water).",
    ingredients: [{ name: "dried white peas", qty: 1.5, unit: "cups" }, onion(2), tomatoes(2), ginger, { name: "garlic", qty: 4, unit: "cloves" }, { name: "garam masala", qty: 2, unit: "tsp" }, { name: "cooking oil", qty: 3, unit: "tbsp" }, { name: "sev", qty: 1.5, unit: "cup" }, { name: "lemons", qty: 1 }, pav],
    steps: ["Pressure-cook the soaked peas until soft.", "Cook onion, ginger, garlic and tomato with chili and garam masala into a spicy gravy.", "Add the peas and water; simmer into a thin, red usal.", "Serve topped with plenty of sev, onion and lemon, with pav."],
  }),
  r({
    id: "mag-ni-dal", name: "Mag ni dal and rice", cuisine: "Gujarati", mainIngredient: "moong dal",
    prepMin: 10, cookMin: 25, difficulty: "easy", tags: ["light"], contains: ["dairy"],
    ingredients: [{ name: "moong dal", qty: 1, unit: "cup" }, tomatoes(1), ginger, greenChilies, ghee, { name: "cumin seeds", qty: 1, unit: "tsp" }, { name: "turmeric", qty: 1, unit: "tsp" }, rice],
    steps: ["Rinse the dal and pressure-cook it with turmeric until soft.", "Temper ghee with cumin, hing, ginger and chilies; add tomato.", "Pour in the dal with water and salt; simmer 5 minutes.", "Serve with rice."],
  }),
  r({
    id: "akha-mag", name: "Akha mag and rotli", cuisine: "Gujarati", mainIngredient: "whole moong",
    prepMin: 10, cookMin: 35, difficulty: "easy", tags: ["filling"], contains: [],
    advancePrep: "Soak the whole moong for 4–6 hours.",
    ingredients: [{ name: "whole moong", qty: 1, unit: "cup" }, onion(1), tomatoes(2), ginger, { name: "garlic", qty: 3, unit: "cloves" }, greenChilies, { name: "cooking oil", qty: 2, unit: "tbsp" }, { name: "turmeric", qty: 1, unit: "tsp" }, { name: "garam masala", qty: 1, unit: "tsp" }, roti],
    steps: ["Pressure-cook the soaked moong until soft but whole.", "Temper oil with mustard, cumin and hing; add onion, ginger, garlic and chilies.", "Add tomato and spices, then the moong with some water; simmer.", "Serve with rotli."],
  }),
  r({
    id: "tindora-bataka", name: "Tindora bataka nu shaak and rotli", cuisine: "Gujarati", mainIngredient: "tindora",
    prepMin: 15, cookMin: 25, difficulty: "easy", tags: ["light"], contains: [],
    ingredients: [{ name: "tindora", qty: 500, unit: "g" }, { name: "potatoes", qty: 2 }, { name: "cooking oil", qty: 3, unit: "tbsp" }, { name: "turmeric", qty: 1, unit: "tsp" }, { name: "garam masala", qty: 1, unit: "tsp" }, roti],
    steps: ["Slice the tindora lengthwise and cube the potatoes.", "Temper oil with mustard seeds, hing and turmeric.", "Add the vegetables and salt, cover, and cook on low until tender.", "Finish with dhana-jeeru or garam masala; serve with rotli."],
  }),
  r({
    id: "flower-nu-shaak", name: "Flower nu shaak and rotli", cuisine: "Gujarati", mainIngredient: "cauliflower",
    prepMin: 15, cookMin: 25, difficulty: "easy", tags: ["light"], contains: [],
    ingredients: [{ name: "cauliflower", qty: 1, unit: "head" }, { name: "potatoes", qty: 2 }, { name: "green peas", qty: 1, unit: "cup" }, tomatoes(2), { name: "cooking oil", qty: 3, unit: "tbsp" }, { name: "turmeric", qty: 1, unit: "tsp" }, { name: "garam masala", qty: 1, unit: "tsp" }, roti],
    steps: ["Cut the cauliflower into small florets and cube the potatoes.", "Temper oil with mustard, cumin and hing; add the vegetables, turmeric and salt.", "Cover and cook on low, then add tomato and peas.", "Finish with dhana-jeeru and a pinch of sugar; serve with rotli."],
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
  "pani-puri": "🫧", "paneer-paratha": "🫓", "veg-lasagna": "🧀", "white-pasta": "🍝", "red-pasta": "🍝",
  "enchiladas": "🫔", "crunchwrap": "🌯", "quesadilla": "🧀", "paneer-tacos": "🌮", "burrito-bowl": "🥙",
  "mexican-bhel": "🥗", "uttapam": "🥞", "medu-vada": "🍩", "white-dhokla": "🟡", "muthiya": "🌿",
  "pudla": "🥞", "paneer-tikka-masala": "🔥", "chole-bhature": "🫓", "dal-makhani": "🍲",
  "methi-matar-paneer": "🫛", "veg-puff": "🥐", "bun-samosa": "🍔", "samosa-chaat": "🥟",
  "egg-curry": "🥚", "veg-pulao": "🍚",
  "methi-gota": "🧆", "dal-vada": "🧆", "bhel-puri": "🍿", "khasta-kachori": "🥯", "dahi-vada": "🥣",
  "khaman": "🟨", "sev-usal": "🌶️", "mag-ni-dal": "🍲", "akha-mag": "🫘", "tindora-bataka": "🥒",
  "flower-nu-shaak": "🥦",
};

// Placeholder family and starter recipes for local development.
// Real family details are entered on the Family page, not stored in git.

import type { Member, Recipe, Settings } from "../shared/types";
import type { PantryStatus } from "./engine/grocery";

export const DEV_TOKEN = "dev-family";

export const DEFAULT_SETTINGS: Settings = {
  timezone: "America/New_York",
  optionsTime: "07:00",
  lockTime: "11:00",
  dinnerTime: "19:30",
  noRepeatDays: 7,
  weeknightMaxMin: 45,
};

export const SEED_MEMBERS: Member[] = [
  { id: "m1", name: "Person 1", isCook: true, diet: "none", allergies: [], avoid: ["beef"], dislikes: [] },
  { id: "m2", name: "Person 2", isCook: false, diet: "none", allergies: [], avoid: ["beef"], dislikes: ["mushrooms"] },
  { id: "m3", name: "Person 3", isCook: false, diet: "none", allergies: ["peanut"], avoid: [], dislikes: [] },
  { id: "m4", name: "Person 4", isCook: false, diet: "none", allergies: [], avoid: [], dislikes: ["okra"] },
  { id: "m5", name: "Person 5", isCook: false, diet: "none", allergies: [], avoid: [], dislikes: [] },
];

/** Ingredients the house always has: never put on the grocery list. */
export const SEED_STAPLES = [
  "salt",
  "black pepper",
  "cooking oil",
  "olive oil",
  "cumin seeds",
  "turmeric",
  "chili powder",
  "garam masala",
  "basmati rice",
  "sugar",
  "garlic",
];

export const SEED_PANTRY: [string, PantryStatus][] = SEED_STAPLES.map((n) => [n, "staple"]);

type R = Omit<Recipe, "totalMin">;
const r = (x: R): Recipe => ({ ...x, totalMin: x.prepMin + x.cookMin });

export const SEED_RECIPES: Recipe[] = [
  r({
    id: "chana-masala", name: "Chana masala", cuisine: "Indian", mainIngredient: "chickpeas",
    prepMin: 10, cookMin: 30, difficulty: "easy", servings: 5, tags: ["filling", "spicy"], contains: [],
    advancePrep: "If using dried chickpeas, soak them overnight.",
    ingredients: [
      { name: "chickpeas", qty: 2, unit: "cans" }, { name: "onion", qty: 2 }, { name: "tomatoes", qty: 3 },
      { name: "ginger", qty: 1, unit: "inch" }, { name: "garlic", qty: 4, unit: "cloves" },
      { name: "chana masala spice", qty: 2, unit: "tbsp" }, { name: "cilantro", qty: 1, unit: "bunch" },
      { name: "cooking oil", qty: 2, unit: "tbsp" }, { name: "basmati rice", qty: 2, unit: "cups" },
    ],
    steps: ["Cook rice.", "Sauté onion, ginger and garlic.", "Add tomatoes and spices; cook down.", "Add chickpeas and simmer 15 minutes.", "Finish with cilantro."],
  }),
  r({
    id: "dal-tadka", name: "Dal tadka and rice", cuisine: "Indian", mainIngredient: "lentils",
    prepMin: 5, cookMin: 25, difficulty: "easy", servings: 5, tags: ["light", "quick"], contains: [],
    ingredients: [
      { name: "toor dal", qty: 1.5, unit: "cups" }, { name: "onion", qty: 1 }, { name: "tomatoes", qty: 2 },
      { name: "garlic", qty: 4, unit: "cloves" }, { name: "cumin seeds", qty: 1, unit: "tsp" },
      { name: "turmeric", qty: 0.5, unit: "tsp" }, { name: "basmati rice", qty: 2, unit: "cups" },
    ],
    steps: ["Pressure-cook dal with turmeric.", "Cook rice.", "Temper cumin, garlic, onion and tomato; pour over dal."],
  }),
  r({
    id: "palak-paneer", name: "Palak paneer", cuisine: "Indian", mainIngredient: "paneer",
    prepMin: 15, cookMin: 25, difficulty: "medium", servings: 5, tags: ["filling"], contains: ["dairy"],
    ingredients: [
      { name: "spinach", qty: 2, unit: "bunches" }, { name: "paneer", qty: 400, unit: "g", allergens: ["dairy"] },
      { name: "onion", qty: 1 }, { name: "cream", qty: 0.25, unit: "cup", allergens: ["dairy"] },
      { name: "garam masala", qty: 1, unit: "tsp" }, { name: "garlic", qty: 3, unit: "cloves" },
      { name: "roti", qty: 10, allergens: ["gluten"] },
    ],
    steps: ["Blanch and purée spinach.", "Sauté onion and garlic.", "Add purée, spices and cream.", "Add paneer cubes; simmer 5 minutes."],
  }),
  r({
    id: "rajma-chawal", name: "Rajma chawal", cuisine: "Indian", mainIngredient: "kidney beans",
    prepMin: 10, cookMin: 40, difficulty: "easy", servings: 5, tags: ["filling"], contains: [],
    advancePrep: "Soak the kidney beans overnight.",
    ingredients: [
      { name: "kidney beans", qty: 1.5, unit: "cups" }, { name: "onion", qty: 2 }, { name: "tomatoes", qty: 3 },
      { name: "ginger", qty: 1, unit: "inch" }, { name: "garam masala", qty: 1, unit: "tsp" },
      { name: "basmati rice", qty: 2, unit: "cups" },
    ],
    steps: ["Pressure-cook soaked beans.", "Make onion-tomato masala.", "Simmer beans in masala 15 minutes.", "Serve with rice."],
  }),
  r({
    id: "aloo-gobi", name: "Aloo gobi", cuisine: "Indian", mainIngredient: "cauliflower",
    prepMin: 10, cookMin: 25, difficulty: "easy", servings: 5, tags: ["light"], contains: [],
    ingredients: [
      { name: "cauliflower", qty: 1, unit: "head" }, { name: "potatoes", qty: 3 }, { name: "onion", qty: 1 },
      { name: "turmeric", qty: 0.5, unit: "tsp" }, { name: "cumin seeds", qty: 1, unit: "tsp" },
      { name: "roti", qty: 10, allergens: ["gluten"] },
    ],
    steps: ["Temper cumin.", "Add onion, potatoes and cauliflower with spices.", "Cover and cook until tender."],
  }),
  r({
    id: "veg-biryani", name: "Vegetable biryani", cuisine: "Indian", mainIngredient: "rice",
    prepMin: 20, cookMin: 40, difficulty: "medium", servings: 5, tags: ["filling", "spicy"], contains: ["dairy"],
    ingredients: [
      { name: "basmati rice", qty: 2, unit: "cups" }, { name: "mixed vegetables", qty: 4, unit: "cups" },
      { name: "yogurt", qty: 0.5, unit: "cup", allergens: ["dairy"] }, { name: "onion", qty: 2 },
      { name: "biryani masala", qty: 2, unit: "tbsp" }, { name: "mint", qty: 1, unit: "bunch" },
    ],
    steps: ["Par-cook rice.", "Cook vegetables in spiced yogurt.", "Layer rice and vegetables; steam 20 minutes."],
  }),
  r({
    id: "chicken-curry", name: "Chicken curry", cuisine: "Indian", mainIngredient: "chicken",
    prepMin: 15, cookMin: 35, difficulty: "medium", servings: 5, tags: ["filling", "spicy"], contains: ["poultry"],
    ingredients: [
      { name: "chicken thighs", qty: 1, unit: "kg" }, { name: "onion", qty: 2 }, { name: "tomatoes", qty: 3 },
      { name: "ginger", qty: 1, unit: "inch" }, { name: "garlic", qty: 6, unit: "cloves" },
      { name: "garam masala", qty: 2, unit: "tsp" }, { name: "basmati rice", qty: 2, unit: "cups" },
    ],
    steps: ["Brown onions.", "Add ginger, garlic, tomatoes and spices.", "Add chicken; simmer 25 minutes.", "Serve with rice."],
  }),
  r({
    id: "egg-curry", name: "Egg curry", cuisine: "Indian", mainIngredient: "eggs",
    prepMin: 10, cookMin: 20, difficulty: "easy", servings: 5, tags: ["quick", "spicy"], contains: ["egg"],
    ingredients: [
      { name: "eggs", qty: 10, allergens: ["egg"] }, { name: "onion", qty: 2 }, { name: "tomatoes", qty: 2 },
      { name: "coconut milk", qty: 1, unit: "can" }, { name: "basmati rice", qty: 2, unit: "cups" },
    ],
    steps: ["Hard-boil and peel eggs.", "Make onion-tomato gravy with coconut milk.", "Add eggs; simmer 5 minutes."],
  }),
  r({
    id: "pasta-primavera", name: "Pasta primavera", cuisine: "Italian", mainIngredient: "pasta",
    prepMin: 10, cookMin: 15, difficulty: "easy", servings: 5, tags: ["quick", "light"], contains: ["dairy"],
    ingredients: [
      { name: "penne", qty: 500, unit: "g", allergens: ["gluten"] }, { name: "zucchini", qty: 2 },
      { name: "bell peppers", qty: 2 }, { name: "cherry tomatoes", qty: 1, unit: "pint" },
      { name: "parmesan", qty: 50, unit: "g", allergens: ["dairy"] }, { name: "olive oil", qty: 3, unit: "tbsp" },
    ],
    steps: ["Boil pasta.", "Sauté vegetables in olive oil.", "Toss together with parmesan."],
  }),
  r({
    id: "penne-arrabbiata", name: "Penne arrabbiata", cuisine: "Italian", mainIngredient: "pasta",
    prepMin: 5, cookMin: 20, difficulty: "easy", servings: 5, tags: ["quick", "spicy"], contains: [],
    ingredients: [
      { name: "penne", qty: 500, unit: "g", allergens: ["gluten"] }, { name: "crushed tomatoes", qty: 1, unit: "can" },
      { name: "red chili flakes", qty: 1, unit: "tsp" }, { name: "garlic", qty: 4, unit: "cloves" },
      { name: "basil", qty: 1, unit: "bunch" },
    ],
    steps: ["Boil pasta.", "Simmer garlic, chili and tomatoes 10 minutes.", "Toss with pasta and basil."],
  }),
  r({
    id: "mushroom-risotto", name: "Mushroom risotto", cuisine: "Italian", mainIngredient: "mushrooms",
    prepMin: 10, cookMin: 35, difficulty: "medium", servings: 5, tags: ["filling"], contains: ["dairy"],
    ingredients: [
      { name: "arborio rice", qty: 2, unit: "cups" }, { name: "mushrooms", qty: 400, unit: "g" },
      { name: "vegetable stock", qty: 6, unit: "cups" }, { name: "parmesan", qty: 60, unit: "g", allergens: ["dairy"] },
      { name: "butter", qty: 2, unit: "tbsp", allergens: ["dairy"] }, { name: "onion", qty: 1 },
    ],
    steps: ["Sauté onion and mushrooms.", "Toast rice.", "Add stock a ladle at a time, stirring.", "Finish with butter and parmesan."],
  }),
  r({
    id: "black-bean-tacos", name: "Black bean tacos", cuisine: "Mexican", mainIngredient: "black beans",
    prepMin: 10, cookMin: 15, difficulty: "easy", servings: 5, tags: ["quick", "light"], contains: [],
    ingredients: [
      { name: "black beans", qty: 2, unit: "cans" }, { name: "corn tortillas", qty: 15 }, { name: "avocados", qty: 2 },
      { name: "red onion", qty: 1 }, { name: "limes", qty: 2 }, { name: "salsa", qty: 1, unit: "jar" },
    ],
    steps: ["Warm beans with cumin.", "Warm tortillas.", "Top with avocado, onion, salsa and lime."],
  }),
  r({
    id: "chicken-fajitas", name: "Chicken fajitas", cuisine: "Mexican", mainIngredient: "chicken",
    prepMin: 15, cookMin: 15, difficulty: "easy", servings: 5, tags: ["quick", "spicy"], contains: ["poultry"],
    ingredients: [
      { name: "chicken breast", qty: 800, unit: "g" }, { name: "bell peppers", qty: 3 }, { name: "onion", qty: 2 },
      { name: "flour tortillas", qty: 10, allergens: ["gluten"] }, { name: "fajita seasoning", qty: 2, unit: "tbsp" },
      { name: "limes", qty: 2 },
    ],
    steps: ["Slice chicken and vegetables.", "Sear chicken with seasoning.", "Add peppers and onion.", "Serve in warm tortillas."],
  }),
  r({
    id: "veg-fried-rice", name: "Vegetable fried rice", cuisine: "Chinese", mainIngredient: "rice",
    prepMin: 10, cookMin: 15, difficulty: "easy", servings: 5, tags: ["quick"], contains: ["egg"],
    ingredients: [
      { name: "cooked rice", qty: 5, unit: "cups" }, { name: "eggs", qty: 3, allergens: ["egg"] },
      { name: "frozen peas and carrots", qty: 2, unit: "cups" }, { name: "soy sauce", qty: 3, unit: "tbsp", allergens: ["soy", "gluten"] },
      { name: "scallions", qty: 1, unit: "bunch" },
    ],
    steps: ["Scramble eggs; set aside.", "Stir-fry vegetables.", "Add rice and soy sauce.", "Fold in eggs and scallions."],
  }),
  r({
    id: "veg-pad-thai", name: "Vegetable pad thai", cuisine: "Thai", mainIngredient: "rice noodles",
    prepMin: 15, cookMin: 15, difficulty: "medium", servings: 5, tags: ["spicy"], contains: ["egg"],
    ingredients: [
      { name: "rice noodles", qty: 400, unit: "g" }, { name: "tofu", qty: 400, unit: "g", allergens: ["soy"] },
      { name: "eggs", qty: 2, allergens: ["egg"] }, { name: "bean sprouts", qty: 2, unit: "cups" },
      { name: "peanuts", qty: 0.5, unit: "cup", allergens: ["peanut"] }, { name: "tamarind paste", qty: 2, unit: "tbsp" },
    ],
    steps: ["Soak noodles.", "Fry tofu.", "Scramble eggs; add noodles and sauce.", "Top with sprouts and peanuts."],
  }),
  r({
    id: "teriyaki-salmon", name: "Teriyaki salmon bowls", cuisine: "Japanese", mainIngredient: "salmon",
    prepMin: 10, cookMin: 20, difficulty: "easy", servings: 5, tags: ["light"], contains: ["fish"],
    ingredients: [
      { name: "salmon fillets", qty: 5, allergens: ["fish"] }, { name: "teriyaki sauce", qty: 0.5, unit: "cup", allergens: ["soy", "gluten"] },
      { name: "broccoli", qty: 2, unit: "heads" }, { name: "basmati rice", qty: 2, unit: "cups" },
      { name: "sesame seeds", qty: 1, unit: "tbsp", allergens: ["sesame"] },
    ],
    steps: ["Cook rice.", "Bake salmon brushed with teriyaki, 15 minutes.", "Steam broccoli.", "Assemble bowls; top with sesame."],
  }),
  r({
    id: "chickpea-salad-bowl", name: "Mediterranean chickpea bowl", cuisine: "Mediterranean", mainIngredient: "chickpeas",
    prepMin: 15, cookMin: 0, difficulty: "easy", servings: 5, tags: ["light", "quick"], contains: ["dairy"],
    ingredients: [
      { name: "chickpeas", qty: 2, unit: "cans" }, { name: "cucumbers", qty: 2 }, { name: "cherry tomatoes", qty: 1, unit: "pint" },
      { name: "feta", qty: 150, unit: "g", allergens: ["dairy"] }, { name: "red onion", qty: 1 },
      { name: "lemons", qty: 2 }, { name: "olive oil", qty: 3, unit: "tbsp" },
    ],
    steps: ["Chop vegetables.", "Toss with chickpeas, feta, lemon and olive oil."],
  }),
  r({
    id: "shakshuka", name: "Shakshuka", cuisine: "Middle Eastern", mainIngredient: "eggs",
    prepMin: 10, cookMin: 25, difficulty: "easy", servings: 5, tags: ["light", "spicy"], contains: ["egg"],
    ingredients: [
      { name: "eggs", qty: 8, allergens: ["egg"] }, { name: "crushed tomatoes", qty: 2, unit: "cans" },
      { name: "bell peppers", qty: 2 }, { name: "onion", qty: 1 }, { name: "paprika", qty: 2, unit: "tsp" },
      { name: "bread", qty: 1, unit: "loaf", allergens: ["gluten"] },
    ],
    steps: ["Sauté onion and peppers.", "Add tomatoes and spices; simmer.", "Crack in eggs; cover until set.", "Serve with bread."],
  }),
  r({
    id: "turkey-chili", name: "Turkey chili", cuisine: "American", mainIngredient: "turkey",
    prepMin: 15, cookMin: 45, difficulty: "easy", servings: 5, tags: ["filling", "spicy"], contains: ["poultry"],
    ingredients: [
      { name: "ground turkey", qty: 700, unit: "g" }, { name: "kidney beans", qty: 2, unit: "cans" },
      { name: "crushed tomatoes", qty: 1, unit: "can" }, { name: "onion", qty: 1 }, { name: "chili powder", qty: 2, unit: "tbsp" },
    ],
    steps: ["Brown turkey and onion.", "Add beans, tomatoes and spices.", "Simmer 40 minutes."],
  }),
  r({
    id: "beef-stir-fry", name: "Beef and broccoli", cuisine: "Chinese", mainIngredient: "beef",
    prepMin: 15, cookMin: 15, difficulty: "medium", servings: 5, tags: ["quick"], contains: ["beef"],
    ingredients: [
      { name: "flank steak", qty: 700, unit: "g" }, { name: "broccoli", qty: 2, unit: "heads" },
      { name: "soy sauce", qty: 4, unit: "tbsp", allergens: ["soy", "gluten"] }, { name: "ginger", qty: 1, unit: "inch" },
      { name: "basmati rice", qty: 2, unit: "cups" },
    ],
    steps: ["Slice beef thinly.", "Sear beef; set aside.", "Stir-fry broccoli.", "Return beef with sauce."],
  }),
  r({
    id: "okra-masala", name: "Bhindi masala", cuisine: "Indian", mainIngredient: "okra",
    prepMin: 15, cookMin: 20, difficulty: "easy", servings: 5, tags: ["light"], contains: [],
    ingredients: [
      { name: "okra", qty: 500, unit: "g" }, { name: "onion", qty: 2 }, { name: "tomatoes", qty: 1 },
      { name: "amchur", qty: 1, unit: "tsp" }, { name: "roti", qty: 10, allergens: ["gluten"] },
    ],
    steps: ["Dry okra well and slice.", "Fry okra until crisp.", "Add onion, tomato and spices."],
  }),
];

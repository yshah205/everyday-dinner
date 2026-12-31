import { it } from "vitest";
import { SEED_RECIPES } from "../../src/worker/seed-data";
it("list", () => {
  const m = new Set<string>();
  for (const r of SEED_RECIPES) for (const i of r.ingredients) m.add(`${i.name}|${i.unit ?? ""}`);
  console.log("ING\n" + [...m].sort().join("\n") + "\nSERVINGS " + [...new Set(SEED_RECIPES.map((r) => r.servings))]);
});

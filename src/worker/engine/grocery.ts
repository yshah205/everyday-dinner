// Builds the grocery list: the dish's ingredients minus staples and what the house has.

import type { Recipe } from "../../shared/types";
import { normalizeName } from "./rules";

export type PantryStatus = "staple" | "have" | "out";

export interface GroceryLine {
  key: string;
  label: string;
  detail: string;
}

function formatQty(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : String(Math.round(qty * 100) / 100);
}

/**
 * Lists only what's missing for the given recipes: skips staples and items marked "have";
 * merges duplicate ingredients across recipes (same unit → quantities summed).
 */
export function buildGroceryList(recipes: Recipe[], pantry: Map<string, PantryStatus>): GroceryLine[] {
  const merged = new Map<string, { label: string; amounts: Map<string, number>; unknown: boolean }>();
  for (const recipe of recipes) {
    for (const ing of recipe.ingredients) {
      const key = normalizeName(ing.name);
      const status = pantry.get(key);
      if (status === "staple" || status === "have") continue;
      const entry = merged.get(key) ?? { label: ing.name.trim(), amounts: new Map(), unknown: false };
      if (ing.qty === undefined) {
        entry.unknown = true;
      } else {
        const unit = ing.unit ?? "";
        entry.amounts.set(unit, (entry.amounts.get(unit) ?? 0) + ing.qty);
      }
      merged.set(key, entry);
    }
  }
  return [...merged.entries()]
    .map(([key, e]) => {
      const parts = [...e.amounts.entries()].map(([unit, qty]) => (unit ? `${formatQty(qty)} ${unit}` : formatQty(qty)));
      if (e.unknown && parts.length === 0) parts.push("as needed");
      return { key, label: e.label.charAt(0).toUpperCase() + e.label.slice(1), detail: parts.join(" + ") };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

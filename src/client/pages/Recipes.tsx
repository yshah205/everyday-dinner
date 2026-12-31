// All dishes as a photo grid, with filter chips (moods and cuisines) and a search box.

import { useState } from "react";
import { MOODS, type Mood } from "../../shared/types";
import { useApp } from "../App";
import { DishPhoto } from "../components/DishPhoto";
import { navigate, useLive } from "../state";

const MOOD_LABELS: Record<Mood, string> = { quick: "⚡ Quick", light: "🥗 Light", filling: "🍛 Filling", spicy: "🌶️ Spicy" };

export function Recipes() {
  const { api, base } = useApp();
  const recipes = useLive(api.recipes, 60000);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  if (!recipes.data) return <p className="muted">{recipes.error ?? "Loading…"}</p>;

  const all = recipes.data.filter((r) => !r.never);
  const switchedOff = recipes.data.filter((r) => r.never);
  const cuisines = [...new Set(all.map((r) => r.recipe.cuisine))].sort();
  const query = q.trim().toLowerCase();
  const shown = all.filter(({ recipe }) => {
    if (filter && !(recipe.tags as string[]).includes(filter) && recipe.cuisine !== filter) return false;
    return !query || recipe.name.toLowerCase().includes(query) || recipe.cuisine.toLowerCase().includes(query);
  });
  const chip = (value: string | null, label: string) => (
    <button key={label} className={`chip ${filter === value ? "on" : ""}`} aria-pressed={filter === value} onClick={() => setFilter(value)}>
      {label}
    </button>
  );

  return (
    <>
      <h1>Recipes</h1>
      <input
        className="search"
        type="search"
        placeholder={`Search ${all.length} dishes`}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search recipes"
      />
      <div className="chips" role="group" aria-label="Filter">
        {chip(null, "All")}
        {MOODS.map((m) => chip(m, MOOD_LABELS[m]))}
        {cuisines.map((c) => chip(c, c))}
      </div>
      <div className="grid">
        {shown.map(({ recipe, allowed }) => (
          <button key={recipe.id} className={`grid-item ${allowed ? "" : "dim"}`} onClick={() => navigate(`${base}/recipe/${recipe.id}`)}>
            <span className="pic">
              <DishPhoto id={recipe.id} emoji={recipe.emoji} name={recipe.name} morph />
            </span>
            <span className="txt">
              <span className="name">{recipe.name}</span>
              <span className="muted small">
                {recipe.totalMin} min · {recipe.cuisine}
              </span>
              {!allowed && <span className="small accent">Doesn't fit everyone</span>}
            </span>
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="muted">No dishes match.</p>}
      {switchedOff.length > 0 && (
        <section className="section">
          <h2>Never suggested</h2>
          <p className="muted small">Tap one to start suggesting it again.</p>
          <div className="row wrap">
            {switchedOff.map(({ recipe }) => (
              <button key={recipe.id} className="chip" onClick={() => navigate(`${base}/recipe/${recipe.id}`)}>
                {recipe.emoji} {recipe.name}
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

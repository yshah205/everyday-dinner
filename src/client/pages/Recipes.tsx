import { useState } from "react";
import { useApp } from "../App";
import { navigate, useLive } from "../state";

export function Recipes() {
  const { api, me, run, base } = useApp();
  const recipes = useLive(api.recipes, 60000);
  const today = useLive(api.today, 15000);
  const [q, setQ] = useState("");
  if (!recipes.data) return <p className="muted">{recipes.error ?? "Loading…"}</p>;

  const voting = today.data?.phase === "voting";
  const query = q.trim().toLowerCase();
  const shown = recipes.data.filter(
    (r) => !r.never && (!query || r.recipe.name.toLowerCase().includes(query) || r.recipe.cuisine.toLowerCase().includes(query)),
  );

  return (
    <>
      <h1>Recipes</h1>
      <input
        className="search"
        type="search"
        placeholder="Search dishes or cuisines"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search recipes"
      />
      {voting && <p className="muted small">Tap "Suggest" to add a dish to tonight's options with your vote.</p>}
      <ul className="list card">
        {shown.map(({ recipe, allowed }) => (
          <li key={recipe.id} className="recipe-row">
            <button className="grow text-left" onClick={() => navigate(`${base}/recipe/${recipe.id}`)}>
              <span className="option-name small-name">{recipe.name}</span>
              <span className="muted small">
                {recipe.cuisine} · {recipe.totalMin} min{!allowed && " · doesn't fit everyone"}
              </span>
            </button>
            {voting && allowed && (
              <button className="btn small-btn" onClick={() => run(() => api.propose(me, recipe.id), () => navigate(base))}>
                Suggest
              </button>
            )}
          </li>
        ))}
        {shown.length === 0 && <li className="muted">No dishes match.</li>}
      </ul>
    </>
  );
}

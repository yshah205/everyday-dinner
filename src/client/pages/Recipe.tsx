// One dish: a big photo, quick facts, ingredients and steps, and a "Start cooking" mode that
// shows one step at a time in big text (handy with busy hands).

import { useState } from "react";
import { macrosFor } from "../../shared/nutrition";
import type { Recipe } from "../../shared/types";
import type { Api } from "../api";
import { useApp } from "../App";
import { DishPhoto, PhotoCredit } from "../components/DishPhoto";
import { navigate, useLive } from "../state";

/** Recipes fetched ahead of time (a card on screen fetches its recipe), so tapping it opens instantly. */
const cache = new Map<string, Recipe & { never?: boolean }>();
export function prefetchRecipe(api: Api, id: string) {
  if (!cache.has(id)) api.recipe(id).then((r) => cache.set(id, r), () => {});
}

export function RecipePage({ id }: { id: string }) {
  const { api, me, run, base } = useApp();
  const live = useLive(() => api.recipe(id).then((r) => (cache.set(id, r), r)), 60000);
  const data = live.data ?? cache.get(id) ?? null;
  const today = useLive(api.today, 15000);
  const [cooking, setCooking] = useState(() => new URLSearchParams(location.search).has("cook"));
  const [confirmNever, setConfirmNever] = useState(false);
  if (!data) {
    // Show the photo right away so the tapped card can glide into it; the rest fades in.
    return (
      <div className="recipe-hero">
        <DishPhoto id={id} emoji="🍽️" name="" morph />
        <p className="muted">{live.error ?? ""}</p>
      </div>
    );
  }
  const voting = today.data?.phase === "voting";
  const onTonight = today.data?.options.some((o) => o.recipe.id === data.id);

  if (cooking) return <CookMode recipe={data} onClose={() => setCooking(false)} />;

  return (
    <>
      <div className="recipe-hero">
        <DishPhoto id={data.id} emoji={data.emoji ?? "🍽️"} name={data.name} morph />
        <button className="btn small-btn back" onClick={() => history.back()}>
          ‹ Back
        </button>
      </div>
      <h1>{data.name}</h1>
      <div className="facts">
        <span className="pill">⏱ {data.totalMin} min</span>
        <span className="pill green">{data.difficulty}</span>
        <span className="pill">{data.cuisine}</span>
        <span className="pill">serves {data.servings}</span>
      </div>
      <p className="muted small m0">
        {data.prepMin} min prep + {data.cookMin} min cooking
      </p>
      <Nutrition recipe={data} />
      {data.advancePrep && (
        <p className="note" style={{ marginTop: 12 }}>
          Prep ahead: {data.advancePrep}
        </p>
      )}
      <div className="stack">
        <button className="btn primary wide" onClick={() => setCooking(true)}>
          👩‍🍳 Start cooking
        </button>
        {voting && !onTonight && !data.never && (
          <button className="btn wide" onClick={() => run(() => api.propose(me, data.id), () => navigate(base))}>
            Suggest for tonight
          </button>
        )}
      </div>
      <section className="section">
        <h2>Ingredients</h2>
        <Ingredients recipe={data} />
      </section>
      <section className="section">
        <h2>Steps</h2>
        <ol className="plain">
          {data.steps.map((s, n) => (
            <li key={n}>{s}</li>
          ))}
        </ol>
      </section>
      <PhotoCredit id={data.id} />
      <div className="section">
        {data.never ? (
          <div className="confirm">
            <p className="m0">This dish is never suggested.</p>
            <button className="btn wide" onClick={() => run(() => api.never(data.id, false), live.refresh)}>
              Suggest it again
            </button>
          </div>
        ) : confirmNever ? (
          <div className="confirm">
            <p className="m0">Stop suggesting {data.name}?</p>
            <div className="row">
              <button className="btn danger grow" onClick={() => run(() => api.never(data.id), () => navigate(`${base}/recipes`))}>
                Stop suggesting
              </button>
              <button className="btn grow" onClick={() => setConfirmNever(false)}>
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button className="link quiet" onClick={() => setConfirmNever(true)}>
            Never suggest this dish
          </button>
        )}
      </div>
    </>
  );
}

function Ingredients({ recipe, big }: { recipe: Recipe; big?: boolean }) {
  return (
    <ul className="plain" style={big ? { fontSize: 22 } : undefined}>
      {recipe.ingredients.map((i) => (
        <li key={i.name}>
          {i.qty !== undefined && (
            <strong>
              {i.qty}
              {i.unit ? ` ${i.unit}` : ""}{" "}
            </strong>
          )}
          {i.name}
        </li>
      ))}
    </ul>
  );
}

function CookMode({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  // Screen 0 is "get everything ready"; then one cooking step per screen.
  const [step, setStep] = useState(0);
  const total = recipe.steps.length;
  return (
    <div className="cook" role="dialog" aria-label={`Cooking ${recipe.name}`}>
      <div className="cook-top">
        <strong>{recipe.name}</strong>
        <button className="btn small-btn" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="cook-progress" aria-hidden="true">
        {Array.from({ length: total + 1 }, (_, i) => (
          <span key={i} className={i <= step ? "done" : ""} />
        ))}
      </div>
      <div className="cook-body">
        {step === 0 ? (
          <>
            <span className="muted">Get these ready</span>
            <Ingredients recipe={recipe} big />
          </>
        ) : (
          <>
            <span className="muted">
              Step {step} of {total}
            </span>
            <p className="cook-step m0">{recipe.steps[step - 1]}</p>
          </>
        )}
      </div>
      <div className="cook-nav">
        <button className="btn" disabled={step === 0} onClick={() => setStep(step - 1)}>
          ‹ Back
        </button>
        {step < total ? (
          <button className="btn primary" onClick={() => setStep(step + 1)}>
            {step === 0 ? "Start" : "Next"} ›
          </button>
        ) : (
          <button className="btn green" onClick={onClose}>
            All done 🎉
          </button>
        )}
      </div>
    </div>
  );
}

/** Per-serving macros, worked out from the ingredient list. */
function Nutrition({ recipe }: { recipe: Recipe }) {
  const m = macrosFor(recipe);
  if (!m) return null;
  return (
    <div className="card nutrition">
      <div className="nutri-grid">
        <span>
          <strong>{m.kcal}</strong>
          kcal
        </span>
        <span>
          <strong>{m.protein}g</strong>
          protein
        </span>
        <span>
          <strong>{m.carbs}g</strong>
          carbs
        </span>
        <span>
          <strong>{m.fat}g</strong>
          fat
        </span>
      </div>
      <p className="muted small m0">Per serving, roughly. Worked out from the ingredients; frying oil and portion size change it.</p>
    </div>
  );
}

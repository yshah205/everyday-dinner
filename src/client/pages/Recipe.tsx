import { useApp } from "../App";
import { navigate, useLive } from "../state";

export function RecipePage({ id }: { id: string }) {
  const { api, me, run, base } = useApp();
  const { data, error } = useLive(() => api.recipe(id), 60000);
  const today = useLive(api.today, 15000);
  if (!data) return <p className="muted">{error ?? "Loading…"}</p>;
  const voting = today.data?.phase === "voting";

  return (
    <>
      <button className="link" onClick={() => history.back()}>
        ‹ Back
      </button>
      <h1>{data.name}</h1>
      <p className="muted">
        {data.cuisine} · {data.totalMin} min ({data.prepMin} prep + {data.cookMin} cook) · {data.difficulty} · serves{" "}
        {data.servings}
      </p>
      {data.advancePrep && <div className="card note">Prep ahead: {data.advancePrep}</div>}
      <section className="section">
        <h2>Ingredients</h2>
        <ul className="plain">
          {data.ingredients.map((i) => (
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
      </section>
      <section className="section">
        <h2>Steps</h2>
        <ol className="plain numbered">
          {data.steps.map((s, n) => (
            <li key={n}>{s}</li>
          ))}
        </ol>
      </section>
      <div className="stack">
        {voting && (
          <button className="btn primary wide" onClick={() => run(() => api.propose(me, data.id), () => navigate(base))}>
            Suggest for tonight
          </button>
        )}
        <button
          className="btn wide ghost danger"
          onClick={() => {
            if (confirm(`Never suggest ${data.name} again?`)) run(() => api.never(data.id), () => navigate(`${base}/recipes`));
          }}
        >
          Never suggest this
        </button>
      </div>
    </>
  );
}

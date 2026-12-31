import { useApp } from "../App";
import { DishPhoto } from "../components/DishPhoto";
import { useLive } from "../state";

export function Groceries() {
  const { api, run } = useApp();
  const { data, error, refresh } = useLive(api.today, 5000);
  if (!data) return <p className="muted">{error ?? "Loading…"}</p>;

  if (data.phase === "voting") {
    return (
      <>
        <h1>Groceries</h1>
        <div className="card center">
          <p className="big-text" style={{ fontSize: 40 }}>🛒</p>
          <p className="big-text">Comes once dinner is decided</p>
          <p className="muted m0">Only what's missing will show here.</p>
        </div>
      </>
    );
  }
  if (data.phase === "off") {
    return (
      <>
        <h1>Groceries</h1>
        <div className="card center">
          <p className="big-text">Nothing to buy</p>
          <p className="muted">Tonight is a night off.</p>
        </div>
      </>
    );
  }

  const left = data.grocery.filter((g) => !g.checked).length;
  return (
    <>
      <h1>Groceries</h1>
      <div className="grocery-hero">
        {data.chosen && (
          <span className="thumb">
            <DishPhoto id={data.chosen.id} emoji={data.chosen.emoji} name={data.chosen.name} />
          </span>
        )}
        <p className="m0">
          <strong>{data.chosen ? `For ${data.chosen.name}` : "Tonight"}</strong>
          <br />
          <span className="muted">{data.grocery.length === 0 ? "Nothing to buy" : left === 0 ? "All bought ✓" : `${left} to buy`}</span>
        </p>
      </div>
      {data.grocery.length === 0 ? (
        <div className="card center">
          <p className="big-text">You have everything 🎉</p>
        </div>
      ) : (
        <ul className="list card">
          {data.grocery.map((g) => (
            <li key={g.key}>
              <label className={`check-row ${g.checked ? "done" : ""}`}>
                <input
                  type="checkbox"
                  checked={g.checked}
                  onChange={(e) => run(() => api.checkGrocery(g.key, e.target.checked), refresh)}
                />
                <span className="grow">{g.label}</span>
                <span className="muted small">{g.detail}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">Staples like salt, oil, rice and spices are left off. Checked items update on every phone.</p>
    </>
  );
}

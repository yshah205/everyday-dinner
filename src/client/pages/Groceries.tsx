import { useApp } from "../App";
import { useLive } from "../state";

export function Groceries() {
  const { api, run } = useApp();
  const { data, error, refresh } = useLive(api.today, 5000);
  if (!data) return <p className="muted">{error ?? "Loading…"}</p>;

  if (data.phase === "early" || data.phase === "voting") {
    return (
      <>
        <h1>Groceries</h1>
        <div className="card center">
          <p className="big-text">List comes at {data.times.lockTime}</p>
          <p className="muted">Once dinner is decided, only what's missing shows here.</p>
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
      <p className="muted">
        {data.chosen ? `For ${data.chosen.name}` : "Tonight"} ·{" "}
        {data.grocery.length === 0 ? "nothing to buy" : left === 0 ? "all bought" : `${left} to buy`}
      </p>
      {data.grocery.length === 0 ? (
        <div className="card center">
          <p className="big-text">You have everything</p>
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

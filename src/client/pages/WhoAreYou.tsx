import type { Member } from "../../shared/types";
import { Face, toPeople } from "../components/People";

export function WhoAreYou({ members, onPick }: { members: Member[]; onPick: (id: string) => void }) {
  const people = toPeople(members);
  return (
    <main className="page">
      <div className="welcome">
        <div className="logo" aria-hidden="true">
          🍛
        </div>
        <h1>Everyday Dinner</h1>
        <p className="muted">Decide tonight's dinner together. Who's this phone for?</p>
      </div>
      <div className="stack who-list">
        {members.map((m, i) => (
          <button key={m.id} className="btn big" onClick={() => onPick(m.id)}>
            <Face person={people[i]} size={40} />
            {m.name}
            {m.isCook && <span className="pill">Cook</span>}
          </button>
        ))}
      </div>
      <p className="muted small" style={{ textAlign: "center" }}>
        You only pick once. This phone will remember you.
      </p>
    </main>
  );
}

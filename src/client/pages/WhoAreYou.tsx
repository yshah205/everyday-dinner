import type { Member } from "../../shared/types";

export function WhoAreYou({ members, onPick }: { members: Member[]; onPick: (id: string) => void }) {
  return (
    <main className="page">
      <h1>Who are you?</h1>
      <p className="muted">Pick your name once. This phone will remember it.</p>
      <div className="stack">
        {members.map((m) => (
          <button key={m.id} className="btn big" onClick={() => onPick(m.id)}>
            {m.name}
            {m.isCook && <span className="pill">Cook</span>}
          </button>
        ))}
      </div>
    </main>
  );
}

import { useState } from "react";
import { ALLERGENS, type Contains, type Member } from "../../shared/types";
import { useApp } from "../App";
import { Face, toPeople } from "../components/People";
import { PinPad } from "../components/PinPad";
import { navigate, useLive } from "../state";

// Everyone is vegetarian, eggs included. These are the only things someone might skip on top of that.
const SKIPPABLE: Contains[] = ["egg", "dairy"];
// Fish and shellfish are never in the recipes, so they aren't offered as allergies.
const ALLERGY_CHOICES = ALLERGENS.filter((a) => a !== "fish" && a !== "shellfish");

export function Family({ onSaved }: { onSaved: () => void }) {
  const { api, me, setMe, base, showTour } = useApp();
  const { data, error, refresh } = useLive(api.members, 60000);
  const [editing, setEditing] = useState<string | null>(null);
  if (!data) return <p className="muted">{error ?? "Loading…"}</p>;
  const meName = data.find((m) => m.id === me)?.name;
  const people = toPeople(data);

  return (
    <>
      <h1>Family</h1>
      <p className="muted">
        This phone belongs to <strong>{meName}</strong>.{" "}
        <button className="link" onClick={() => setMe(null)}>
          Switch person
        </button>
      </p>
      <div className="stack">
        {data.map((m) =>
          editing === m.id ? (
            <MemberForm
              key={m.id}
              member={m}
              onDone={() => {
                setEditing(null);
                refresh();
                onSaved();
              }}
            />
          ) : (
            <button key={m.id} className="card text-left member" onClick={() => setEditing(m.id)}>
              <Face person={people.find((p) => p.id === m.id)!} size={46} />
              <span className="member-text grow">
                <span className="member-name">
                  {m.name} {m.id === me && <span className="pill green">You</span>} {m.isCook && <span className="pill">Cook</span>}
                </span>
                <span className="muted small">{describe(m)}</span>
              </span>
              <span className="muted" aria-hidden="true">
                Edit ›
              </span>
            </button>
          ),
        )}
      </div>
      <p className="muted small">Dishes with someone's allergies or foods they don't eat are never suggested. Dislikes just make a dish less likely.</p>
      <button className="card row-link text-left" onClick={() => navigate(`${base}/widget`)}>
        <span>
          📱 <strong>Home Screen widget</strong> <span className="muted">· see tonight without opening the app</span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <ChangePin />
      <button className="card row-link text-left" onClick={showTour}>
        <span>
          💡 <strong>How to use the app</strong> <span className="muted">· show the quick tour again</span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
    </>
  );
}

/** Change the family PIN: type the current one, then the new one. Every other phone then asks for it once. */
function ChangePin() {
  const { api } = useApp();
  const [step, setStep] = useState<"closed" | "current" | "next" | "done">("closed");
  const [current, setCurrent] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (step === "closed" || step === "done") {
    return (
      <button className="card row-link text-left" onClick={() => (setError(null), setStep("current"))}>
        <span>
          🔒 <strong>Change family PIN</strong>{" "}
          <span className="muted">{step === "done" ? "· changed. Tell the family the new one" : "· everyone enters it once per phone"}</span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
    );
  }
  return (
    <div className="card pin-change">
      <p>
        <strong>{step === "current" ? "Current PIN" : "New PIN"}</strong>
      </p>
      <PinPad
        key={`${step}${error}`}
        initialError={error}
        onSubmit={async (pin) => {
          setError(null);
          if (step === "current") {
            setCurrent(pin);
            setStep("next");
            return null;
          }
          try {
            await api.changePin(pin, current);
          } catch (e) {
            setStep("current");
            setError(e instanceof Error ? e.message : "Something went wrong");
            return null;
          }
          setStep("done");
          return null;
        }}
      />
      <button className="link quiet" onClick={() => setStep("closed")}>
        Cancel
      </button>
    </div>
  );
}

function describe(m: Member): string {
  const parts: string[] = [];
  if (m.allergies.length) parts.push(`allergic to ${m.allergies.join(", ")}`);
  if (m.avoid.length) parts.push(`doesn't eat ${m.avoid.join(", ")}`);
  if (m.dislikes.length) parts.push(`dislikes ${m.dislikes.join(", ")}`);
  if (!parts.length) return "Eats everything vegetarian";
  const text = parts.join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function MemberForm({ member, onDone }: { member: Member; onDone: () => void }) {
  const { api, run } = useApp();
  const [m, setM] = useState(member);
  const [dislikes, setDislikes] = useState(member.dislikes.join(", "));
  const save = () =>
    run(
      () =>
        api.updateMember({
          ...m,
          dislikes: dislikes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      onDone,
    );

  return (
    <div className="card form">
      <label>
        Name
        <input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
      </label>
      <fieldset>
        <legend>Allergies</legend>
        <div className="row wrap">
          {ALLERGY_CHOICES.map((a) => (
            <button
              key={a}
              type="button"
              className={`chip ${m.allergies.includes(a) ? "on" : ""}`}
              aria-pressed={m.allergies.includes(a)}
              onClick={() => setM({ ...m, allergies: toggle(m.allergies, a) })}
            >
              {a}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Doesn't eat</legend>
        <div className="row wrap">
          {SKIPPABLE.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip ${m.avoid.includes(c) ? "on" : ""}`}
              aria-pressed={m.avoid.includes(c)}
              onClick={() => setM({ ...m, avoid: toggle(m.avoid, c) })}
            >
              {c}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Dislikes (comma separated)
        <input value={dislikes} placeholder="mushrooms, okra" onChange={(e) => setDislikes(e.target.value)} />
      </label>
      <div className="row">
        <button className="btn grow ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn grow primary" onClick={save}>
          Save
        </button>
      </div>
    </div>
  );
}

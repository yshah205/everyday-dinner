// Family members as coloured faces (initials), used on the home page, groceries and family pages.

import type { Member } from "../../shared/types";

const COLORS = ["#c2410c", "#2563eb", "#15803d", "#9333ea", "#0f766e", "#b45309", "#be185d"];

export type Person = { id: string; name: string; short: string; color: string };

/** Each person's initial (two letters when two names start alike) and a fixed colour. */
export function toPeople(members: Pick<Member, "id" | "name">[]): Person[] {
  const firsts = members.map((m) => m.name.trim().charAt(0).toUpperCase());
  return members.map((m, i) => {
    const clash = firsts.filter((f) => f === firsts[i]).length > 1;
    const short = clash ? m.name.trim().slice(0, 2) : firsts[i];
    return { id: m.id, name: m.name, short: short || "?", color: COLORS[i % COLORS.length] };
  });
}

export function Face({ person, size = 28, empty }: { person: Person; size?: number; empty?: boolean }) {
  return (
    <span
      className={`av ${empty ? "empty" : ""}`}
      style={{ width: size, height: size, fontSize: size * 0.4, ...(empty ? {} : { background: person.color }) }}
      title={person.name}
    >
      {person.short}
    </span>
  );
}

export function Faces({ people, empty, size }: { people: Person[]; empty?: boolean; size?: number }) {
  if (people.length === 0) return null;
  return (
    <span className="avatars" aria-label={people.map((p) => p.name).join(", ")}>
      {people.map((p) => (
        <Face key={p.id} person={p} empty={empty} size={size} />
      ))}
    </span>
  );
}

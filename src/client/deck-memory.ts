// Where this phone is in today's swipe deck: "Change my answers" mode, which card, and what
// undo would take back. Answers themselves are saved on the server; this only keeps your
// place, so opening a recipe or switching apps doesn't send you back to the start.
// Kept on this phone for one family member and one day; other days are cleared.

export type DeckPlace = { review: number | null; undo: string[] };

type Store = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
};

const PREFIX = "ed:deck:";
const keyFor = (token: string, date: string, member: string) => `${PREFIX}${token}:${date}:${member}`;
const EMPTY: DeckPlace = { review: null, undo: [] };

export function loadPlace(store: Store, token: string, date: string, member: string): DeckPlace {
  try {
    const v = JSON.parse(store.getItem(keyFor(token, date, member)) ?? "null");
    const review = typeof v?.review === "number" && v.review >= 0 ? Math.floor(v.review) : null;
    const undo = Array.isArray(v?.undo) ? v.undo.filter((x: unknown): x is string => typeof x === "string") : [];
    return { review, undo };
  } catch {
    return EMPTY;
  }
}

export function savePlace(store: Store, token: string, date: string, member: string, place: DeckPlace): void {
  try {
    const key = keyFor(token, date, member);
    // Forget other days, so old places don't pile up.
    for (let i = store.length - 1; i >= 0; i--) {
      const k = store.key(i);
      if (k?.startsWith(`${PREFIX}${token}:`) && !k.startsWith(`${PREFIX}${token}:${date}:`)) store.removeItem(k);
    }
    if (place.review === null && place.undo.length === 0) store.removeItem(key);
    else store.setItem(key, JSON.stringify(place));
  } catch {
    // Private browsing or full storage: the deck still works, it just won't remember the place.
  }
}

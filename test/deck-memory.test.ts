import { describe, expect, it } from "vitest";
import { loadPlace, savePlace } from "../src/client/deck-memory";

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

describe("your place in the swipe deck", () => {
  it("comes back after leaving the deck (e.g. opening a recipe)", () => {
    const s = fakeStorage();
    savePlace(s, "fam", "2027-01-01", "m1", { review: 2, undo: ["a", "b"] });
    expect(loadPlace(s, "fam", "2027-01-01", "m1")).toEqual({ review: 2, undo: ["a", "b"] });
  });

  it("belongs to one person and one day", () => {
    const s = fakeStorage();
    savePlace(s, "fam", "2027-01-01", "m1", { review: 1, undo: ["a"] });
    expect(loadPlace(s, "fam", "2027-01-01", "m2")).toEqual({ review: null, undo: [] });
    expect(loadPlace(s, "fam", "2027-01-02", "m1")).toEqual({ review: null, undo: [] });
  });

  it("clears other days and empty places, and ignores broken data", () => {
    const s = fakeStorage();
    savePlace(s, "fam", "2027-01-01", "m1", { review: 1, undo: ["a"] });
    savePlace(s, "fam", "2027-01-02", "m1", { review: 0, undo: [] });
    expect([...s.m.keys()]).toEqual(["ed:deck:fam:2027-01-02:m1"]);
    savePlace(s, "fam", "2027-01-02", "m1", { review: null, undo: [] });
    expect(s.m.size).toBe(0);
    s.setItem("ed:deck:fam:2027-01-02:m1", "{not json");
    expect(loadPlace(s, "fam", "2027-01-02", "m1")).toEqual({ review: null, undo: [] });
  });
});

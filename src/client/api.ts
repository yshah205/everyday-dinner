// Talks to the Worker API. Every call goes through `request` so errors surface the same way.

import type { DiaryView, Member, Mood, RatingScore, Recipe, RecipeSummary, TodayView } from "../shared/types";

/** A test clock for trying different times of day locally: open the page with ?now=2027-01-11T16:05:00Z */
const NOW_KEY = "ed:debug-now";
const fromUrl = new URLSearchParams(location.search).get("now");
if (fromUrl) sessionStorage.setItem(NOW_KEY, fromUrl);
if (fromUrl === "") sessionStorage.removeItem(NOW_KEY);
export const debugNow = sessionStorage.getItem(NOW_KEY);

export class ApiError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

/** Fired when the server asks for the family PIN, so the app can show the PIN screen. */
export const LOCKED_EVENT = "ed:locked";
function failed(res: Response, data: unknown, fallback: string): never {
  const message = (data as { error?: string }).error ?? `${fallback} (${res.status})`;
  if (res.status === 401 && message === "Enter the family PIN") window.dispatchEvent(new Event(LOCKED_EVENT));
  throw new ApiError(message, res.status);
}

/** No answer from the server at all (no signal, Wi-Fi dropped): say so plainly. */
const OFFLINE = "No internet connection, so that didn't save. Try again when you're back online.";
async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ApiError(OFFLINE, 0);
  }
}

async function request<T>(token: string, path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (debugNow) headers["x-debug-now"] = debugNow;
  const res = await send(`/api/h/${encodeURIComponent(token)}${path}`, {
    method: init?.method ?? (init?.body !== undefined ? "POST" : "GET"),
    headers,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) failed(res, data, "Request failed");
  return data as T;
}

/** Sends a photo as raw bytes (not JSON). */
async function upload(token: string, path: string, photo: Blob): Promise<void> {
  const headers: Record<string, string> = { "content-type": photo.type };
  if (debugNow) headers["x-debug-now"] = debugNow;
  const res = await send(`/api/h/${encodeURIComponent(token)}${path}`, { method: "PUT", headers, body: photo });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) failed(res, data, "Upload failed");
}

export const api = (token: string) => ({
  access: () => request<{ pinSet: boolean; unlocked: boolean }>(token, "/access"),
  unlock: (pin: string) => request(token, "/unlock", { body: { pin } }),
  changePin: (next: string, current?: string) => request(token, "/pin", { method: "PUT", body: { next, current } }),
  widgetKey: () => request<{ key: string | null }>(token, "/widget-key"),
  today: () => request<TodayView>(token, "/today"),
  swipe: (memberId: string, recipeId: string, yes: boolean | null) =>
    request<{ matched: boolean }>(token, "/swipe", { body: { memberId, recipeId, yes } }),
  vote: (memberId: string, recipeId: string) => request(token, "/vote", { body: { memberId, recipeId } }),
  more: (memberId: string, mood?: Mood) => request(token, "/more", { body: { memberId, mood } }),
  propose: (memberId: string, recipeId: string) => request(token, "/propose", { body: { memberId, recipeId } }),
  nightOff: (memberId: string, off: boolean, reason?: string) =>
    request(token, "/night-off", { body: { memberId, off, reason } }),
  decide: (memberId: string) => request(token, "/decide", { body: { memberId } }),
  undecide: (memberId: string) => request(token, "/undecide", { body: { memberId } }),
  rate: (memberId: string, score: RatingScore, date?: string) => request(token, "/rate", { body: { memberId, score, date } }),
  never: (recipeId: string, never = true) => request(token, "/never", { body: { recipeId, never } }),
  checkGrocery: (key: string, checked: boolean) => request(token, "/grocery", { body: { key, checked } }),
  recipes: () => request<{ recipe: RecipeSummary; allowed: boolean; never: boolean }[]>(token, "/recipes"),
  recipe: (id: string) => request<Recipe & { never?: boolean }>(token, `/recipes/${encodeURIComponent(id)}`),
  members: () => request<Member[]>(token, "/members"),
  diary: (month?: string) => request<DiaryView>(token, `/diary${month ? `?month=${month}` : ""}`),
  addPhoto: (memberId: string, date: string, photo: Blob) =>
    upload(token, `/photo/${date}?memberId=${encodeURIComponent(memberId)}`, photo),
  removePhoto: (memberId: string, date: string) =>
    request(token, `/photo/${date}?memberId=${encodeURIComponent(memberId)}`, { method: "DELETE" }),
  updateMember: (m: Member) => request(token, `/members/${encodeURIComponent(m.id)}`, { method: "PUT", body: m }),
});

export type Api = ReturnType<typeof api>;

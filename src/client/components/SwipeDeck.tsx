// Tonight's options as a deck of photo cards. Swipe right (or tap 👍) for yes, left (👎) for no.
// When everyone says yes to the same dish it's a match and dinner is decided. Once you've been
// through the deck you see the family's top picks and who is still swiping.

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { MOODS, type Mood, type OptionView, type TodayView } from "../../shared/types";
import { useApp } from "../App";
import { loadPlace, savePlace } from "../deck-memory";
import { prefetchRecipe } from "../pages/Recipe";
import { navigate } from "../state";
import { DishPhoto } from "./DishPhoto";
import { Faces, toPeople, type Person } from "./People";

const MOOD_LABELS: Record<Mood, string> = { light: "🥗 Something light", quick: "⚡ Quick", filling: "🍛 Filling", spicy: "🌶️ Spicy" };
const SWIPE_AT = 90;
const TAP_SLOP = 8; // px a finger can wobble and still count as a tap // px of drag that counts as a swipe

type Props = { t: TodayView; refresh: () => Promise<void>; lastHadText: (date: string, today: string) => string };

export function SwipeDeck({ t, refresh, lastHadText }: Props) {
  const { api, me, run, base, token } = useApp();
  const people = toPeople(t.members);
  // My answers show the moment I swipe; the server catches up a moment later.
  const [local, setLocal] = useState<Record<string, boolean | null>>({});
  // Your place in the deck is kept on this phone, so opening a recipe and coming back resumes it.
  const [place] = useState(() => loadPlace(localStorage, token, t.date, me));
  const [undo, setUndo] = useState<string[]>(place.undo);
  // Going through the deck again ("Change my answers"), from this card.
  const [review, setReview] = useState<number | null>(place.review !== null && place.review < t.options.length ? place.review : null);
  useEffect(() => savePlace(localStorage, token, t.date, me, { review, undo }), [token, t.date, me, review, undo]);
  const [confirming, setConfirming] = useState(false);

  const answer = (o: OptionView): boolean | undefined => {
    if (o.recipe.id in local) return local[o.recipe.id] ?? undefined;
    return o.yes.includes(me) ? true : o.no.includes(me) ? false : undefined;
  };
  const queue = review !== null ? t.options.slice(review) : t.options.filter((o) => answer(o) === undefined);
  const card = queue[0];
  useEffect(() => {
    if (card) prefetchRecipe(api, card.recipe.id);
  }, [api, card?.recipe.id]);
  const position = card ? t.options.indexOf(card) + 1 : t.options.length;

  // If an answer doesn't reach the server (no internet), put the card back so nothing is lost silently.
  const forget = (id: string) =>
    setLocal((l) => {
      const { [id]: _, ...rest } = l;
      return rest;
    });
  const swipe = async (o: OptionView, yes: boolean) => {
    const was = review;
    setLocal((l) => ({ ...l, [o.recipe.id]: yes }));
    setUndo((u) => [...u, o.recipe.id]);
    if (review !== null) setReview(review + 1 >= t.options.length ? null : review + 1);
    if (await run(() => api.swipe(me, o.recipe.id, yes), refresh)) return;
    forget(o.recipe.id);
    setUndo((u) => u.filter((id) => id !== o.recipe.id));
    setReview(was);
  };
  const takeBack = async () => {
    const id = undo[undo.length - 1];
    if (!id) return;
    const was = review;
    setUndo((u) => u.slice(0, -1));
    setLocal((l) => ({ ...l, [id]: null }));
    if (review !== null) setReview(Math.max(0, review - 1));
    if (await run(() => api.swipe(me, id, null), refresh)) return;
    forget(id);
    setUndo((u) => [...u, id]);
    setReview(was);
  };

  const finished = new Set(t.swipedAll);
  if (!card && !finished.has(me)) finished.add(me); // my last swipe is still on its way
  const waiting = people.filter((p) => !finished.has(p.id));

  return (
    <section className="tonight">
      <div className="tonight-head">
        <h2>Tonight</h2>
        <span className="muted small">{card ? `${position} of ${t.options.length}` : "Your picks are in"}</span>
      </div>
      {card ? (
        <>
          <Card key={card.recipe.id} o={card} people={people} me={me} today={t.date} lastHadText={lastHadText} onSwipe={(yes) => swipe(card, yes)} onOpen={() => navigate(`${base}/recipe/${card.recipe.id}`)} earlier={review !== null ? answer(card) : undefined} />
          <div className="swipe-buttons">
            <button className="round-btn no" onClick={() => swipe(card, false)} aria-label={`No to ${card.recipe.name}`}>
              👎
            </button>
            <button className="round-btn small" onClick={takeBack} disabled={undo.length === 0} aria-label="Undo last swipe">
              ↶
            </button>
            <button className="round-btn small" onClick={() => navigate(`${base}/recipe/${card.recipe.id}`)} aria-label={`${card.recipe.name} recipe`}>
              i
            </button>
            <button className="round-btn yes" onClick={() => swipe(card, true)} aria-label={`Yes to ${card.recipe.name}`}>
              👍
            </button>
          </div>
          <p className="muted small center m0">Swipe right for yes, left for no</p>
          {review !== null && (
            <button className="link quiet" onClick={() => setReview(null)}>
              Done changing answers
            </button>
          )}
        </>
      ) : (
        <>
          <TopPicks t={t} people={people} />
          <SomethingElse t={t} refresh={refresh} />
        </>
      )}

      <div className="tonight-foot muted">
        <span>
          {finished.size} of {people.length} have swiped
          {t.decideAt && ` · decides at ${clockText(t.decideAt)}`}
        </span>
        {waiting.length > 0 && finished.size > 0 && (
          <span className="row-tight">
            waiting on <Faces people={waiting} empty />
          </span>
        )}
      </div>

      {!card && (
        <>
          {confirming ? (
            <div className="confirm">
              <p className="m0">
                <strong>{names(waiting)}</strong> {waiting.length === 1 ? "hasn't" : "haven't"} finished swiping. Decide anyway?
              </p>
              <div className="row">
                <button className="btn primary grow" onClick={() => run(() => api.decide(me), refresh)}>
                  Decide now
                </button>
                <button className="btn grow" onClick={() => setConfirming(false)}>
                  Wait
                </button>
              </div>
            </div>
          ) : (
            <button
              className={`btn wide ${finished.size * 2 >= people.length ? "primary" : ""}`}
              onClick={() => (waiting.length > 0 ? setConfirming(true) : run(() => api.decide(me), refresh))}
            >
              {waiting.length === 0 ? "Everyone's in · Decide dinner" : "Decide dinner"}
            </button>
          )}
          <button className="link quiet" onClick={() => { setUndo([]); setReview(0); }}>
            Change my answers
          </button>
        </>
      )}
    </section>
  );
}

/** One card you can drag. Past SWIPE_AT it flies off and counts as an answer. */
function Card({ o, people, me, today, lastHadText, onSwipe, onOpen, earlier }: {
  o: OptionView;
  /** While changing your answers: what you said last time. */
  earlier?: boolean;
  people: Person[];
  me: string;
  today: string;
  lastHadText: (date: string, today: string) => string;
  onSwipe: (yes: boolean) => void;
  /** A tap (no drag) opens the dish's details. */
  onOpen: () => void;
}) {
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);

  const moved = useRef(0); // furthest the finger got from where it started
  const down = (e: PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
    moved.current = 0;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); // keep the drag even if the finger leaves the card
    } catch {
      // Not every pointer can be captured; the drag still works without it.
    }
  };
  const move = (e: PointerEvent) => {
    if (!start.current) return;
    moved.current = Math.max(moved.current, Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y));
    setDx(e.clientX - start.current.x);
  };
  // Saves the answer the moment you let go (no waiting on a timer), so a swipe can never get lost.
  const up = (e: PointerEvent) => {
    if (!start.current) return; // pointerup and pointercancel can both arrive
    start.current = null;
    if (e.type === "pointerup" && moved.current < TAP_SLOP) {
      setDx(0);
      return onOpen();
    }
    if (Math.abs(dx) < SWIPE_AT) return setDx(0);
    onSwipe(dx > 0);
  };

  const others = people.filter((p) => p.id !== me && o.yes.includes(p.id));
  const style = dx === 0 ? undefined : { transform: `translateX(${dx}px) rotate(${dx / 18}deg)`, transition: start.current ? "none" : "transform 0.2s ease" };

  return (
    <div className="deck">
      <div className="swipe-card" style={style} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <DishPhoto id={o.recipe.id} emoji={o.recipe.emoji} name={o.recipe.name} morph />
        <span className="stamp yes" style={{ opacity: Math.max(0, Math.min(1, dx / SWIPE_AT)) }}>YES</span>
        <span className="stamp no" style={{ opacity: Math.max(0, Math.min(1, -dx / SWIPE_AT)) }}>NOPE</span>
        {others.length > 0 && (
          <span className="card-likes">
            <Faces people={others} size={24} /> said yes
          </span>
        )}
        <div className="card-body">
          <span className="card-name">{o.recipe.name}</span>
          <span className="tile-meta">
            {o.recipe.totalMin} min · {o.recipe.difficulty} · {o.recipe.cuisine}
          </span>
          {o.lastHad && <span className="tile-meta">{lastHadText(o.lastHad, today)}</span>}
          {earlier !== undefined && <span className={`earlier ${earlier ? "yes" : "no"}`}>You said {earlier ? "yes 👍" : "no 👎"} before</span>}
          <MacroRow r={o.recipe} />
        </div>
      </div>
    </div>
  );
}

/** Calories, protein, carbs and fat per serving, as small pills. */
export function MacroRow({ r, dark }: { r: OptionView["recipe"]; dark?: boolean }) {
  const m = r.macros;
  if (!m) return null;
  return (
    <span className={`macros ${dark ? "dark" : ""}`} aria-label={`About ${m.kcal} calories, ${m.protein} grams protein, ${m.carbs} grams carbs, ${m.fat} grams fat per serving`}>
      <span className="macro kcal">🔥 {m.kcal} kcal</span>
      <span className="macro">
        <b>{m.protein}g</b> protein
      </span>
      <span className="macro">
        <b>{m.carbs}g</b> carbs
      </span>
      <span className="macro">
        <b>{m.fat}g</b> fat
      </span>
    </span>
  );
}

/** After the last card: ask for more cards, a mood, or pick any dish. New cards join the deck. */
function SomethingElse({ t, refresh }: { t: TodayView; refresh: () => Promise<void> }) {
  const { api, me, run, base, token } = useApp();
  return (
    <div className="card something-else">
      <p className="m0">
        <strong>Not feeling any of these?</strong>
      </p>
      {t.canAskOthers && (
        <button className="btn wide" onClick={() => run(() => api.more(me), refresh)}>
          🔄 Show me 3 more dishes
        </button>
      )}
      <div className="row wrap">
        {MOODS.map((m) => (
          <button key={m} className="chip" onClick={() => run(() => api.more(me, m), refresh)}>
            {MOOD_LABELS[m]}
          </button>
        ))}
      </div>
      <button className="btn wide ghost" onClick={() => navigate(`${base}/recipes`)}>
        📖 Suggest any dish
      </button>
    </div>
  );
}

function TopPicks({ t, people }: { t: TodayView; people: Person[] }) {
  const { base } = useApp();
  const ranked = t.options
    .map((o, i) => ({ o, i, n: new Set([...o.yes, ...o.votes]).size }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, 5); // room for a dish someone just suggested, even on a tie
  if (ranked.length === 0) {
    return <p className="card muted m0">Nobody has said yes to anything yet. Try "None of these" below for more ideas.</p>;
  }
  return (
    <div className="card top-picks">
      <p className="small muted m0">Family favourites so far</p>
      {ranked.map(({ o, n }, i) => (
        <button key={o.recipe.id} className="pick-row text-left" onClick={() => navigate(`${base}/recipe/${o.recipe.id}`)}>
          <span className="thumb">
            <DishPhoto id={o.recipe.id} emoji={o.recipe.emoji} name={o.recipe.name} />
          </span>
          <span className="grow">
            <strong>
              {i === 0 ? "🥇 " : ""}
              {o.recipe.name}
            </strong>
            <br />
            <span className="muted small">
              {n} {n === 1 ? "yes" : "yeses"}
            </span>
          </span>
          <Faces people={people.filter((p) => o.yes.includes(p.id) || o.votes.includes(p.id))} size={24} />
        </button>
      ))}
    </div>
  );
}

function names(people: { name: string }[]): string {
  const n = people.map((p) => p.name);
  return n.length <= 1 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
}

/** "16:00" → "4 pm", "18:30" → "6:30 pm". */
export function clockText(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

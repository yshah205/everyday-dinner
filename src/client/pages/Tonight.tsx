// The home page: this week's dinners as a strip of photos, last night's rating, one card for
// tonight (photo tiles to vote on, or the decided dish), and "none of these" behind one button.

import { useState } from "react";
import { MOODS, type HistoryDay, type Mood, type RatingScore, type TodayView } from "../../shared/types";
import { useApp } from "../App";
import { DishPhoto } from "../components/DishPhoto";
import { Faces, toPeople } from "../components/People";
import { PhotoButton } from "../components/PhotoButton";
import { navigate, useLive } from "../state";

const MOOD_LABELS: Record<Mood, string> = { light: "🥗 Light", quick: "⚡ Quick", filling: "🍛 Filling", spicy: "🌶️ Spicy" };
const RATING_LABELS: Record<RatingScore, string> = { loved: "❤️ Loved it", fine: "👍 Fine", disliked: "👎 Not great" };
const RATING_WORDS: Record<RatingScore, string> = { loved: "loved", fine: "fine", disliked: "didn't like" };

type Props = { t: TodayView; refresh: () => Promise<void> };

export function Tonight() {
  const { api } = useApp();
  const { data, error, refresh } = useLive(api.today);
  if (!data) return <p className="muted">{error ?? "Loading…"}</p>;
  return <Home t={data} refresh={refresh} />;
}

function Home({ t, refresh }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ? t.history.find((h) => h.date === picked) : undefined;
  return (
    <>
      <header className="home-head">
        <h1>{weekday(t.date)}</h1>
        <span className="muted">{shortDate(t.date)}</span>
      </header>
      <WeekStrip t={t} picked={picked} onPick={(d) => setPicked(d === picked ? null : d)} />
      {picked && <DayDetail date={picked} day={day} />}
      <RateLastNight t={t} refresh={refresh} />
      <TonightCard t={t} refresh={refresh} />
      <MoreChoices t={t} refresh={refresh} />
      <GroceryCard t={t} />
    </>
  );
}

// ---- The week strip ----

function WeekStrip({ t, picked, onPick }: { t: TodayView; picked: string | null; onPick: (date: string) => void }) {
  const history = new Map(t.history.map((h) => [h.date, h]));
  return (
    <div className="week-strip">
      {weekDates(t.date).map((date) => {
        const isToday = date === t.date;
        const isPast = date < t.date;
        const h = history.get(date);
        const label = new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" });
        const cls = [
          "day",
          isToday && "today",
          !isPast && !isToday && "future",
          isPast && !h && "empty-past",
          picked === date && "picked",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <button
            key={date}
            className={cls}
            disabled={!isPast || !h}
            onClick={() => onPick(date)}
            aria-label={`${label}: ${h ? (h.dish?.name ?? h.offReason) : isToday ? "today" : "nothing recorded"}`}
          >
            <span className="dot" aria-hidden="true">
              {isToday ? <TodayMark t={t} /> : h ? <DayMark h={h} /> : isPast ? "·" : ""}
            </span>
            {label}
          </button>
        );
      })}
    </div>
  );
}

function TodayMark({ t }: { t: TodayView }) {
  if (t.phase === "off") return <>{offMark(t.offReason)}</>;
  if (t.chosen) return <DishPhoto id={t.chosen.id} emoji={t.chosen.emoji} name={t.chosen.name} photo={t.photo?.url} />;
  return <>?</>;
}

function DayMark({ h }: { h: HistoryDay }) {
  if (h.dish) return <DishPhoto id={h.dish.id} emoji={h.dish.emoji} name={h.dish.name} photo={h.photo?.url} />;
  return <>{offMark(h.offReason)}</>;
}

function DayDetail({ date, day }: { date: string; day?: HistoryDay }) {
  const { base } = useApp();
  if (!day) return null;
  const when = new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
  if (!day.dish) {
    return (
      <div className="card day-detail">
        <span className="chosen-emoji" aria-hidden="true">{offMark(day.offReason)}</span>
        <div>
          <span className="muted small">{when}</span>
          <p className="m0">
            <strong>{day.offReason}</strong>
          </p>
        </div>
      </div>
    );
  }
  return (
    <button className="card day-detail text-left" onClick={() => navigate(`${base}/recipe/${day.dish!.id}`)}>
      <span className="thumb">
        <DishPhoto id={day.dish.id} emoji={day.dish.emoji} name={day.dish.name} photo={day.photo?.url} />
      </span>
      <span className="grow">
        <span className="muted small">{when}</span>
        <br />
        <strong>{day.dish.name}</strong>
        <br />
        <span className="muted small">{day.ratings.length > 0 ? ratingSummary(day) : "No ratings"}</span>
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );
}

// ---- Rating, the morning after ----

function RateLastNight({ t, refresh }: Props) {
  const { api, me, run } = useApp();
  const last = t.history[0];
  if (!last?.dish || last.date !== addDays(t.date, -1)) return null;
  if (last.ratings.some((r) => r.memberId === me)) return null;
  const dish = last.dish;
  return (
    <div className="card rating" style={{ marginBottom: 14 }}>
      <div className="rate-card m0">
        <span className="thumb">
          <DishPhoto id={dish.id} emoji={dish.emoji} name={dish.name} photo={last.photo?.url} />
        </span>
        <p className="m0">
          <strong>How was last night's {dish.name.toLowerCase()}?</strong>
          <br />
          <span className="muted small">Helps pick better dinners</span>
        </p>
      </div>
      <div className="row">
        {(Object.keys(RATING_LABELS) as RatingScore[]).map((s) => (
          <button key={s} className="btn" onClick={() => run(() => api.rate(me, s, last.date), refresh)}>
            {RATING_LABELS[s]}
          </button>
        ))}
      </div>
      {!last.photo && <PhotoButton date={last.date} label="📸 Add a photo of it" className="link quiet" onDone={refresh} />}
    </div>
  );
}

// ---- Tonight's card ----

function TonightCard({ t, refresh }: Props) {
  if (t.phase === "voting") return <Voting t={t} refresh={refresh} />;
  if (t.phase === "off") return <Off t={t} refresh={refresh} />;
  return <Decided t={t} refresh={refresh} />;
}

function Voting({ t, refresh }: Props) {
  const { api, me, run, base } = useApp();
  // The vote shows the moment you tap; the server catches up a moment later.
  const [pending, setPending] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const people = toPeople(t.members);
  const serverVote = t.options.find((o) => o.votes.includes(me))?.recipe.id;
  const myVote = pending ?? serverVote;
  const votersOf = (id: string) => {
    const ids = new Set(t.options.find((o) => o.recipe.id === id)?.votes.filter((v) => v !== me));
    if (myVote === id) ids.add(me);
    return people.filter((p) => ids.has(p.id));
  };
  const voted = new Set([...t.options.flatMap((o) => o.votes), ...(myVote ? [me] : [])]);
  const waiting = people.filter((p) => !voted.has(p.id));
  const enough = voted.size * 2 >= people.length;

  const vote = (id: string) => {
    setPending(id);
    run(() => api.vote(me, id), () => refresh().then(() => setPending(null)));
  };
  const decide = () => run(() => api.decide(me), refresh);

  return (
    <section className="tonight">
      <div className="tonight-head">
        <h2>Tonight</h2>
        <span className="muted small">{myVote ? "Tap another to change" : "Tap the one you want"}</span>
      </div>
      {t.options.map((o) => {
        const mine = myVote === o.recipe.id;
        return (
          <div key={o.recipe.id} className={`tile ${mine ? "mine" : ""}`}>
            <button className="tile-hit" onClick={() => vote(o.recipe.id)} aria-pressed={mine} aria-label={`Vote for ${o.recipe.name}`} />
            <DishPhoto id={o.recipe.id} emoji={o.recipe.emoji} name={o.recipe.name} />
            <div className="tile-top">
              <span className="vote-pill">{mine ? "✓ Your vote" : "Vote"}</span>
              <button className="info-btn" onClick={() => navigate(`${base}/recipe/${o.recipe.id}`)} aria-label={`${o.recipe.name} recipe`}>
                i
              </button>
            </div>
            <div className="tile-body">
              <span className="grow">
                <span className="tile-name">{o.recipe.name}</span>
                <span className="tile-meta">
                  {o.recipe.totalMin} min · {o.recipe.difficulty}
                  {o.lastHad && ` · ${lastHadText(o.lastHad, t.date)}`}
                </span>
              </span>
              <Faces people={votersOf(o.recipe.id)} />
            </div>
          </div>
        );
      })}
      <div className="tonight-foot muted">
        <span>
          {voted.size} of {people.length} voted
        </span>
        {waiting.length > 0 && voted.size > 0 && (
          <span className="row-tight">
            waiting on <Faces people={waiting} empty />
          </span>
        )}
      </div>
      {confirming ? (
        <div className="confirm">
          <p className="m0">
            <strong>{names(waiting)}</strong> {waiting.length === 1 ? "hasn't" : "haven't"} voted yet. Decide anyway?
          </p>
          <div className="row">
            <button className="btn primary grow" onClick={decide}>
              Decide now
            </button>
            <button className="btn grow" onClick={() => setConfirming(false)}>
              Wait
            </button>
          </div>
        </div>
      ) : (
        <button
          className={`btn wide ${enough ? "primary" : ""}`}
          onClick={() => (waiting.length > 0 ? setConfirming(true) : decide())}
        >
          {waiting.length === 0 ? "Everyone voted · Decide dinner" : "Decide dinner"}
        </button>
      )}
    </section>
  );
}

function Decided({ t, refresh }: Props) {
  const { api, me, run, base } = useApp();
  const change = (
    <button className="link quiet" onClick={() => run(() => api.undecide(me), refresh)}>
      Change dinner
    </button>
  );
  if (!t.chosen) {
    return (
      <div className="card tonight">
        <h2 className="m0">Tonight</h2>
        <p className="big-text m0">No dinner picked</p>
        <p className="muted small m0">{t.lockReason}</p>
        {change}
      </div>
    );
  }
  const dish = t.chosen;
  const by = t.photo && t.members.find((m) => m.id === t.photo!.by)?.name;
  return (
    <section className="card hero-card">
      <div className="hero-photo">
        <DishPhoto id={dish.id} emoji={dish.emoji} name={dish.name} photo={t.photo?.url} />
        <span className="pill light">Tonight 🎉</span>
        {by && <span className="pill light photo-by">📸 {by}</span>}
      </div>
      <div className="hero-body">
        <div>
          <p className="hero-name">{dish.name}</p>
          <p className="muted m0">
            {dish.totalMin} min · {dish.difficulty} · {dish.cuisine}
          </p>
          {t.lockReason && <p className="muted small m0">{t.lockReason}</p>}
        </div>
        {dish.advancePrep && <p className="note small">Prep: {dish.advancePrep}</p>}
        <div className="row">
          <button className="btn primary grow" onClick={() => navigate(`${base}/recipe/${dish.id}?cook=1`)}>
            👩‍🍳 Start cooking
          </button>
          <button className="btn grow" onClick={() => navigate(`${base}/recipe/${dish.id}`)}>
            Recipe
          </button>
        </div>
        <PhotoButton
          date={t.date}
          label={t.photo ? "📸 Retake photo" : "📸 Add tonight's photo"}
          className={t.photo ? "link quiet" : "btn wide ghost"}
          onDone={refresh}
        />
        <div>{change}</div>
      </div>
    </section>
  );
}

function Off({ t, refresh }: Props) {
  const { api, me, run } = useApp();
  return (
    <div className="card tonight">
      <h2 className="m0">Tonight</h2>
      <div className="chosen">
        <span className="chosen-emoji" aria-hidden="true">{offMark(t.offReason)}</span>
        <div>
          <p className="hero-name">{t.offReason ?? "Night off"}</p>
          <p className="muted m0">No cooking and nothing to buy.</p>
        </div>
      </div>
      <button className="btn wide" onClick={() => run(() => api.nightOff(me, false), refresh)}>
        Plan dinner after all
      </button>
    </div>
  );
}

// ---- Everything else, behind one button ----

function MoreChoices({ t, refresh }: Props) {
  const { api, me, run, base } = useApp();
  const [open, setOpen] = useState(false);
  if (t.phase !== "voting") return null;
  const done = () => {
    setOpen(false);
    return refresh();
  };
  return (
    <div className="more">
      <button className="btn wide ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
        None of these / not cooking
      </button>
      {open && (
        <div className="card more-panel">
          {t.canAskOthers && (
            <button className="btn wide" onClick={() => run(() => api.more(me), done)}>
              Show me 3 others
            </button>
          )}
          <p className="muted small m0">Or in the mood for something…</p>
          <div className="row wrap">
            {MOODS.map((m) => (
              <button key={m} className="chip" onClick={() => run(() => api.more(me, m), done)}>
                {MOOD_LABELS[m]}
              </button>
            ))}
          </div>
          <button className="btn wide ghost" onClick={() => navigate(`${base}/recipes`)}>
            Pick any dish
          </button>
          <hr />
          <div className="row">
            <button className="btn grow ghost" onClick={() => run(() => api.nightOff(me, true, "Eating out"), done)}>
              🍴 Eating out
            </button>
            <button className="btn grow ghost" onClick={() => run(() => api.nightOff(me, true, "Leftovers"), done)}>
              🫙 Leftovers
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GroceryCard({ t }: { t: TodayView }) {
  const { base } = useApp();
  if (t.phase === "off") return null;
  const decided = t.phase === "locked";
  const missing = t.grocery.filter((g) => !g.checked);
  const status = !decided ? "once dinner is decided" : missing.length === 0 ? "nothing to buy" : `${missing.length} to buy`;
  return (
    <button className="card row-link grocery-card" onClick={() => navigate(`${base}/groceries`)}>
      <span>
        🛒 <strong>Groceries</strong> <span className="muted">· {status}</span>
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );
}

// ---- Small helpers ----

function names(people: { name: string }[]): string {
  const n = people.map((p) => p.name);
  return n.length <= 1 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
}

function ratingSummary(day: HistoryDay): string {
  return (Object.keys(RATING_WORDS) as RatingScore[])
    .map((s) => [s, day.ratings.filter((r) => r.score === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${n} ${RATING_WORDS[s]}`)
    .join(" · ");
}

/** "had last week", "had 3 weeks ago", "had in March". */
export function lastHadText(date: string, today: string): string {
  const days = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86_400_000);
  if (days <= 1) return "had yesterday";
  if (days < 7) return `had ${days} days ago`;
  if (days < 14) return "had last week";
  if (days < 60) return `had ${Math.floor(days / 7)} weeks ago`;
  return `had in ${new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { month: "long", timeZone: "UTC" })}`;
}

export function offMark(reason: string | null): string {
  if (reason === "Eating out") return "🍴";
  if (reason === "Leftovers") return "🫙";
  return "🌙";
}

function addDays(date: string, n: number): string {
  return new Date(new Date(`${date}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
}

/** Monday to Sunday of the week that contains `date` (YYYY-MM-DD). */
function weekDates(date: string): string[] {
  const d = new Date(`${date}T12:00:00Z`);
  const monday = d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000;
  return Array.from({ length: 7 }, (_, i) => new Date(monday + i * 86_400_000).toISOString().slice(0, 10));
}

function weekday(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", timeZone: "UTC" });
}

function shortDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

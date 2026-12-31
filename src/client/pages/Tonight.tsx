// The home page: today's date, a strip with this week's dinners, one card for tonight,
// and everything else ("none of these", night off) folded behind one button.

import { useState } from "react";
import { MOODS, type HistoryDay, type Mood, type RatingScore, type TodayView } from "../../shared/types";
import { useApp } from "../App";
import { navigate, useLive } from "../state";

const MOOD_LABELS: Record<Mood, string> = { light: "Light", quick: "Quick", filling: "Filling", spicy: "Spicy" };
const RATING_LABELS: Record<RatingScore, string> = { loved: "❤️ Loved it", fine: "👍 Fine", disliked: "👎 Not great" };
const RATING_WORDS: Record<RatingScore, string> = { loved: "loved", fine: "fine", disliked: "didn't like" };
const AVATAR_COLORS = ["#c2410c", "#2563eb", "#15803d", "#9333ea", "#0f766e", "#b45309", "#be185d"];

type Props = { t: TodayView; refresh: () => void };
type Person = { id: string; name: string; short: string; color: string };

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
        <span className="muted">Dinner {clock(t.times.dinnerTime)}</span>
      </header>
      <WeekStrip t={t} picked={picked} onPick={(d) => setPicked(d === picked ? null : d)} />
      {picked && <DayDetail date={picked} day={day} />}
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
        const mark = isToday ? todayMark(t) : h ? dayMark(h) : "";
        const label = new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" });
        const cls = ["day", isToday && "today", !isPast && !isToday && "future", picked === date && "picked"].filter(Boolean).join(" ");
        return (
          <button
            key={date}
            className={cls}
            disabled={!isPast}
            onClick={() => onPick(date)}
            aria-label={`${label}: ${h ? (h.dish?.name ?? h.offReason) : isToday ? "today" : "nothing recorded"}`}
          >
            <span className="dot" aria-hidden="true">{mark}</span>
            {label}
          </button>
        );
      })}
    </div>
  );
}

function DayDetail({ date, day }: { date: string; day?: HistoryDay }) {
  const { base } = useApp();
  const when = new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <div className="card day-detail">
      <span className="muted small">{when}</span>
      {!day && <p className="m0">Nothing recorded.</p>}
      {day?.dish && (
        <button className="row-link m0" onClick={() => navigate(`${base}/recipe/${day.dish!.id}`)}>
          <span>
            {day.dish.emoji} <strong>{day.dish.name}</strong>
            {day.ratings.length > 0 && <span className="muted small"> · {ratingSummary(day)}</span>}
          </span>
          <span aria-hidden="true">›</span>
        </button>
      )}
      {day && !day.dish && <p className="m0">{offMark(day.offReason)} {day.offReason}</p>}
    </div>
  );
}

// ---- Tonight's card ----

function TonightCard({ t, refresh }: Props) {
  if (t.phase === "early") {
    return (
      <div className="card tonight">
        <div className="tonight-head">
          <strong>Tonight</strong>
        </div>
        <p className="big-text m0">Options arrive at {clock(t.times.optionsTime)}</p>
        <p className="muted small m0">Dinner is decided at {clock(t.times.lockTime)}.</p>
      </div>
    );
  }
  if (t.phase === "voting") return <Voting t={t} refresh={refresh} />;
  if (t.phase === "off") return <Off t={t} refresh={refresh} />;
  return <Decided t={t} refresh={refresh} />;
}

function Voting({ t, refresh }: Props) {
  const { api, me, run, base } = useApp();
  const people = useMemoPeople(t);
  const myVote = t.options.find((o) => o.votes.includes(me))?.recipe.id;
  const voted = new Set(t.options.flatMap((o) => o.votes));
  const waiting = people.filter((p) => !voted.has(p.id));
  return (
    <div className="card tonight">
      <div className="tonight-head">
        <strong>Tonight</strong>
        <span className="muted small">decided at {clock(t.times.lockTime)}</span>
      </div>
      {t.options.map((o) => {
        const mine = myVote === o.recipe.id;
        return (
          <div key={o.recipe.id} className={`opt ${mine ? "mine" : ""}`}>
            <button className="opt-vote" onClick={() => run(() => api.vote(me, o.recipe.id), refresh)} aria-pressed={mine}>
              <span className="opt-emoji" aria-hidden="true">{o.recipe.emoji}</span>
              <span className="grow">
                <span className="opt-name">
                  {o.recipe.name}
                  {mine && <span className="accent"> ✓</span>}
                </span>
                <span className="muted small">
                  {o.recipe.totalMin} min · {o.recipe.difficulty}
                </span>
              </span>
              <Avatars people={people.filter((p) => o.votes.includes(p.id))} />
            </button>
            <button className="opt-info" onClick={() => navigate(`${base}/recipe/${o.recipe.id}`)} aria-label={`${o.recipe.name} recipe`}>
              ›
            </button>
          </div>
        );
      })}
      <div className="tonight-foot muted small">
        <span>
          {voted.size} of {people.length} voted{myVote ? "" : " · tap a dish to vote"}
        </span>
        {waiting.length > 0 && voted.size > 0 && (
          <span className="row-tight">
            waiting on <Avatars people={waiting} empty />
          </span>
        )}
      </div>
    </div>
  );
}

function Decided({ t, refresh }: Props) {
  const { base } = useApp();
  if (!t.chosen) {
    return (
      <div className="card tonight">
        <div className="tonight-head">
          <strong>Tonight</strong>
        </div>
        <p className="big-text m0">No dinner picked</p>
        <p className="muted small m0">{t.lockReason}</p>
      </div>
    );
  }
  return (
    <div className="card tonight">
      <div className="tonight-head">
        <strong>Tonight</strong>
        <span className="muted small">{t.lockReason}</span>
      </div>
      <div className="chosen">
        <span className="chosen-emoji" aria-hidden="true">{t.chosen.emoji}</span>
        <div>
          <p className="hero-name m0">{t.chosen.name}</p>
          <p className="muted m0">
            {t.chosen.totalMin} min · {t.chosen.difficulty} · {t.chosen.cuisine}
          </p>
        </div>
      </div>
      {t.chosen.advancePrep && <p className="note small">Prep: {t.chosen.advancePrep}</p>}
      <button className="btn primary wide" onClick={() => navigate(`${base}/recipe/${t.chosen!.id}`)}>
        View recipe
      </button>
      {t.phase === "evening" && <Rating t={t} refresh={refresh} />}
    </div>
  );
}

function Rating({ t, refresh }: Props) {
  const { api, me, run } = useApp();
  const mine = t.ratings.find((r) => r.memberId === me)?.score;
  return (
    <div className="rating">
      <p className="m0">
        <strong>How was dinner?</strong>{" "}
        <span className="muted small">
          {t.ratings.length} of {t.members.length} rated
        </span>
      </p>
      <div className="row">
        {(Object.keys(RATING_LABELS) as RatingScore[]).map((s) => (
          <button key={s} className={`btn grow small-text ${mine === s ? "primary" : ""}`} aria-pressed={mine === s} onClick={() => run(() => api.rate(me, s), refresh)}>
            {RATING_LABELS[s]}
          </button>
        ))}
      </div>
    </div>
  );
}

function Off({ t, refresh }: Props) {
  const { api, me, run } = useApp();
  return (
    <div className="card tonight">
      <div className="tonight-head">
        <strong>Tonight</strong>
      </div>
      <div className="chosen">
        <span className="chosen-emoji" aria-hidden="true">{offMark(t.offReason)}</span>
        <div>
          <p className="hero-name m0">{t.offReason ?? "Night off"}</p>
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
  if (t.phase !== "voting" && t.phase !== "early") return null;
  const voting = t.phase === "voting";
  const done = () => {
    setOpen(false);
    refresh();
  };
  return (
    <div className="more">
      <button className="btn wide" aria-expanded={open} onClick={() => setOpen(!open)}>
        {voting ? "None of these / not cooking" : "Not cooking tonight?"}
      </button>
      {open && (
        <div className="card more-panel">
          {voting && (
            <>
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
            </>
          )}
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
  const decided = t.phase === "locked" || t.phase === "evening";
  const missing = t.grocery.filter((g) => !g.checked);
  const status = !decided ? `after ${clock(t.times.lockTime)}` : missing.length === 0 ? "nothing to buy" : `${missing.length} to buy`;
  return (
    <button className="card row-link grocery-card" onClick={() => navigate(`${base}/groceries`)}>
      <span>
        🛒 <strong>Groceries</strong> <span className="muted">· {status}</span>
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );
}

// ---- Small pieces ----

function Avatars({ people, empty }: { people: Person[]; empty?: boolean }) {
  if (people.length === 0) return null;
  return (
    <span className="avatars" aria-label={people.map((p) => p.name).join(", ")}>
      {people.map((p) => (
        <span key={p.id} className={`av ${empty ? "empty" : ""}`} style={empty ? undefined : { background: p.color }} title={p.name}>
          {p.short}
        </span>
      ))}
    </span>
  );
}

/** Each person's initial (two letters when two names start alike) and a fixed color. */
function useMemoPeople(t: TodayView): Person[] {
  const firsts = t.members.map((m) => m.name.trim().charAt(0).toUpperCase());
  return t.members.map((m, i) => {
    const clash = firsts.filter((f) => f === firsts[i]).length > 1;
    const short = clash ? m.name.trim().slice(0, 2) : firsts[i];
    return { id: m.id, name: m.name, short: short || "?", color: AVATAR_COLORS[i % AVATAR_COLORS.length] };
  });
}

function ratingSummary(day: HistoryDay): string {
  return (Object.keys(RATING_WORDS) as RatingScore[])
    .map((s) => [s, day.ratings.filter((r) => r.score === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${n} ${RATING_WORDS[s]}`)
    .join(" · ");
}

function todayMark(t: TodayView): string {
  if (t.phase === "off") return offMark(t.offReason);
  return t.chosen?.emoji ?? "?";
}

function dayMark(h: HistoryDay): string {
  return h.dish ? h.dish.emoji : offMark(h.offReason);
}

function offMark(reason: string | null): string {
  if (reason === "Eating out") return "🍴";
  if (reason === "Leftovers") return "🫙";
  return "🌙";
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

/** "19:30" → "7:30 pm". */
function clock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h < 12 ? "am" : "pm";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

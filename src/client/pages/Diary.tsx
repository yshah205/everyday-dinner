// The family's food diary: one month as a grid of dinner photos, a few numbers about it,
// and the full story of any day you tap (photo, who took it, what everyone thought).

import { useState } from "react";
import type { DiaryView, HistoryDay, RatingScore } from "../../shared/types";
import { useApp } from "../App";
import { DishPhoto } from "../components/DishPhoto";
import { Faces, toPeople } from "../components/People";
import { PhotoButton } from "../components/PhotoButton";
import { navigate, useLive } from "../state";
import { offMark } from "./Tonight";

const SCORES: { score: RatingScore; label: string }[] = [
  { score: "loved", label: "❤️ Loved it" },
  { score: "fine", label: "👍 Fine" },
  { score: "disliked", label: "👎 Not great" },
];

export function Diary() {
  const [month, setMonth] = useState<string | undefined>(undefined);
  return <DiaryMonth key={month ?? "now"} month={month} onMonth={setMonth} />;
}

function DiaryMonth({ month, onMonth }: { month?: string; onMonth: (m: string) => void }) {
  const { api } = useApp();
  const { data, error, refresh } = useLive(() => api.diary(month), 30000);
  const [picked, setPicked] = useState<string | null>(null);
  if (!data) return <p className="muted">{error ?? "Loading…"}</p>;
  const days = new Map(data.days.map((d) => [d.date, d]));
  const day = picked ? days.get(picked) : undefined;
  const canGoForward = data.month < data.today.slice(0, 7);

  return (
    <>
      <header className="diary-head">
        <h1>Diary</h1>
        <div className="month-nav">
          <button className="icon-btn" onClick={() => onMonth(shiftMonth(data.month, -1))} aria-label="Previous month">
            ‹
          </button>
          <strong>{monthName(data.month)}</strong>
          <button className="icon-btn" disabled={!canGoForward} onClick={() => onMonth(shiftMonth(data.month, 1))} aria-label="Next month">
            ›
          </button>
        </div>
      </header>
      <Stats d={data} />
      <div className="month-grid" role="grid" aria-label={monthName(data.month)}>
        {["M", "T", "W", "T", "F", "S", "S"].map((w, i) => (
          <span key={i} className="wd" aria-hidden="true">
            {w}
          </span>
        ))}
        {monthCells(data.month).map((date, i) => {
          if (!date) return <span key={`b${i}`} />;
          const h = days.get(date);
          const cls = ["cell", h && "has", date === data.today && "today", picked === date && "picked", date > data.today && "future"]
            .filter(Boolean)
            .join(" ");
          return (
            <button key={date} className={cls} disabled={!h} onClick={() => setPicked(picked === date ? null : date)} aria-label={cellLabel(date, h)}>
              {h?.dish ? (
                <DishPhoto id={h.dish.id} emoji={h.dish.emoji} name={h.dish.name} photo={h.photo?.url} />
              ) : h ? (
                <span className="off" aria-hidden="true">{offMark(h.offReason)}</span>
              ) : null}
              <span className="num">{Number(date.slice(8))}</span>
              {h?.photo && <span className="cam" aria-hidden="true">📸</span>}
            </button>
          );
        })}
      </div>
      {day && <DayStory d={data} day={day} refresh={refresh} />}
      {data.days.length === 0 && <p className="muted center">No dinners here yet. Decided dinners show up here, with any photos you take.</p>}
    </>
  );
}

function Stats({ d }: { d: DiaryView }) {
  const cooked = d.days.filter((x) => x.dish);
  const kinds = new Set(cooked.map((x) => x.dish!.id));
  const loves = new Map<string, { name: string; n: number }>();
  for (const x of cooked) {
    const n = x.ratings.filter((r) => r.score === "loved").length;
    if (n === 0) continue;
    const cur = loves.get(x.dish!.id) ?? { name: x.dish!.name, n: 0 };
    loves.set(x.dish!.id, { name: cur.name, n: cur.n + n });
  }
  const best = [...loves.values()].sort((a, b) => b.n - a.n)[0];
  return (
    <div className="stats">
      <div className="stat">
        <strong>{cooked.length}</strong>
        <span>dinners cooked</span>
      </div>
      <div className="stat">
        <strong>{kinds.size}</strong>
        <span>different dishes</span>
      </div>
      <div className="stat">
        <strong className="stat-name">{best ? best.name : "–"}</strong>
        <span>{best ? "most loved" : "no ratings yet"}</span>
      </div>
    </div>
  );
}

function DayStory({ d, day, refresh }: { d: DiaryView; day: HistoryDay; refresh: () => Promise<void> }) {
  const { base } = useApp();
  const people = toPeople(d.members);
  const when = new Date(`${day.date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  const recent = day.date === d.today || day.date === shiftDay(d.today, -1);
  if (!day.dish) {
    return (
      <div className="card day-story">
        <span className="muted small">{when}</span>
        <p className="hero-name m0">
          {offMark(day.offReason)} {day.offReason}
        </p>
      </div>
    );
  }
  const by = day.photo && d.members.find((m) => m.id === day.photo!.by)?.name;
  return (
    <section className="card hero-card day-story">
      <div className="hero-photo">
        <DishPhoto id={day.dish.id} emoji={day.dish.emoji} name={day.dish.name} photo={day.photo?.url} />
        {by && <span className="pill light">📸 {by}</span>}
      </div>
      <div className="hero-body">
        <div>
          <span className="muted small">{when}</span>
          <p className="hero-name m0">{day.dish.name}</p>
        </div>
        {day.ratings.length === 0 ? (
          <p className="muted small m0">Nobody rated it</p>
        ) : (
          SCORES.map(({ score, label }) => {
            const who = people.filter((p) => day.ratings.some((r) => r.memberId === p.id && r.score === score));
            if (who.length === 0) return null;
            return (
              <div key={score} className="row-tight">
                <span className="small">{label}</span>
                <Faces people={who} />
              </div>
            );
          })
        )}
        <div className="row">
          <button className="btn grow" onClick={() => navigate(`${base}/recipe/${day.dish!.id}`)}>
            Recipe
          </button>
          {recent && <PhotoButton date={day.date} label={day.photo ? "📸 Retake" : "📸 Add photo"} className="btn grow" onDone={refresh} />}
        </div>
      </div>
    </section>
  );
}

// ---- Dates ----

/** The month's days laid out Monday-first, with blanks (null) before the 1st. */
function monthCells(month: string): (string | null)[] {
  const first = new Date(`${month}-01T12:00:00Z`);
  const blanks = (first.getUTCDay() + 6) % 7;
  const daysIn = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return [
    ...Array<null>(blanks).fill(null),
    ...Array.from({ length: daysIn }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
}

function shiftMonth(month: string, n: number): string {
  const d = new Date(`${month}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

function shiftDay(date: string, n: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

function monthName(month: string): string {
  return new Date(`${month}-01T12:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
}

function cellLabel(date: string, h?: HistoryDay): string {
  const d = new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
  return h ? `${d}: ${h.dish?.name ?? h.offReason}${h.photo ? ", with photo" : ""}` : d;
}

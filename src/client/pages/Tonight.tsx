import { MOODS, type Mood, type RatingScore, type RecipeSummary, type TodayView } from "../../shared/types";
import { useApp } from "../App";
import { navigate, useLive } from "../state";

const MOOD_LABELS: Record<Mood, string> = { light: "Light", quick: "Quick", filling: "Filling", spicy: "Spicy" };
const RATING_LABELS: Record<RatingScore, string> = { loved: "Loved it", fine: "Fine", disliked: "Didn't like it" };

export function Tonight() {
  const { api } = useApp();
  const { data, error, refresh } = useLive(api.today);
  if (!data) return <p className="muted">{error ?? "Loading…"}</p>;
  return (
    <>
      {data.phase === "early" && <Early t={data} refresh={refresh} />}
      {data.phase === "voting" && <Voting t={data} refresh={refresh} />}
      {(data.phase === "locked" || data.phase === "evening") && <Decided t={data} refresh={refresh} />}
      {data.phase === "off" && <Off t={data} refresh={refresh} />}
    </>
  );
}

type Props = { t: TodayView; refresh: () => void };

function Early({ t, refresh }: Props) {
  return (
    <>
      <h1>Tonight</h1>
      <div className="card center">
        <p className="big-text">Options arrive at {t.times.optionsTime}</p>
        <p className="muted">Dinner is decided at {t.times.lockTime}.</p>
      </div>
      <NightOff refresh={refresh} />
    </>
  );
}

function Voting({ t, refresh }: Props) {
  const { api, me, run, base } = useApp();
  const voted = new Set(t.options.flatMap((o) => o.votes));
  const myVote = t.options.find((o) => o.votes.includes(me))?.recipe.id;
  const names = new Map(t.members.map((m) => [m.id, m.name]));
  return (
    <>
      <h1>Tonight's options</h1>
      <p className="muted">
        {voted.size} of {t.members.length} voted · decided at {t.times.lockTime}
      </p>
      <div className="stack">
        {t.options.map((o) => (
          <OptionCard
            key={o.recipe.id}
            recipe={o.recipe}
            voters={o.votes.map((id) => names.get(id) ?? "?")}
            mine={myVote === o.recipe.id}
            onVote={() => run(() => api.vote(me, o.recipe.id), refresh)}
            onOpen={() => navigate(`${base}/recipe/${o.recipe.id}`)}
          />
        ))}
      </div>

      <section className="section">
        <h2>None of these?</h2>
        {t.canAskOthers && (
          <button className="btn wide" onClick={() => run(() => api.more(me), refresh)}>
            Show me others
          </button>
        )}
        <p className="muted small">Or pick a mood:</p>
        <div className="row wrap">
          {MOODS.map((m) => (
            <button key={m} className="chip" onClick={() => run(() => api.more(me, m), refresh)}>
              {MOOD_LABELS[m]}
            </button>
          ))}
        </div>
        <button className="btn wide ghost" onClick={() => navigate(`${base}/recipes`)}>
          Pick a dish
        </button>
      </section>
      <NightOff refresh={refresh} />
    </>
  );
}

function OptionCard(props: {
  recipe: RecipeSummary;
  voters: string[];
  mine: boolean;
  onVote: () => void;
  onOpen: () => void;
}) {
  const { recipe, voters, mine } = props;
  return (
    <div className={`card option ${mine ? "mine" : ""}`}>
      <button className="option-main" onClick={props.onVote} aria-pressed={mine}>
        <span className="option-name">{recipe.name}</span>
        <span className="muted small">
          {recipe.cuisine} · {recipe.totalMin} min · {recipe.difficulty}
        </span>
        <span className="vote-line">
          {mine ? <strong className="accent">✓ Your vote</strong> : <span className="accent">Tap to vote</span>}
          {voters.length > 0 && <span className="muted small">{voters.join(", ")}</span>}
        </span>
      </button>
      <button className="link small" onClick={props.onOpen}>
        Recipe
      </button>
    </div>
  );
}

function Decided({ t, refresh }: Props) {
  const { base } = useApp();
  if (!t.chosen) {
    return (
      <>
        <h1>Tonight</h1>
        <div className="card center">
          <p className="big-text">No dinner picked</p>
          <p className="muted">{t.lockReason}</p>
        </div>
      </>
    );
  }
  const missing = t.grocery.filter((g) => !g.checked);
  return (
    <>
      <h1>Tonight</h1>
      <div className="card hero">
        <p className="eyebrow">Dinner at {t.times.dinnerTime}</p>
        <p className="hero-name">{t.chosen.name}</p>
        <p className="muted">
          {t.chosen.totalMin} min · {t.chosen.difficulty} · {t.chosen.cuisine}
        </p>
        <p className="muted small">{t.lockReason}</p>
        <button className="btn primary wide" onClick={() => navigate(`${base}/recipe/${t.chosen!.id}`)}>
          View recipe
        </button>
      </div>
      {t.chosen.advancePrep && <div className="card note">Prep note: {t.chosen.advancePrep}</div>}
      <button className="card row-link" onClick={() => navigate(`${base}/groceries`)}>
        <span>
          <strong>Groceries</strong>
          <br />
          <span className="muted small">
            {missing.length === 0 ? "Nothing to buy" : `Missing: ${missing.map((g) => g.label).join(", ")}`}
          </span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      {t.phase === "evening" && <Rating t={t} refresh={refresh} />}
    </>
  );
}

function Rating({ t, refresh }: Props) {
  const { api, me, run } = useApp();
  const mine = t.ratings.find((r) => r.memberId === me)?.score;
  return (
    <section className="section">
      <h2>How was dinner?</h2>
      <div className="row">
        {(Object.keys(RATING_LABELS) as RatingScore[]).map((s) => (
          <button
            key={s}
            className={`btn grow ${mine === s ? "primary" : ""}`}
            aria-pressed={mine === s}
            onClick={() => run(() => api.rate(me, s), refresh)}
          >
            {RATING_LABELS[s]}
          </button>
        ))}
      </div>
      <p className="muted small">
        {t.ratings.length} of {t.members.length} rated
      </p>
    </section>
  );
}

function Off({ t, refresh }: Props) {
  const { api, me, run } = useApp();
  return (
    <>
      <h1>Tonight</h1>
      <div className="card center">
        <p className="big-text">{t.offReason ?? "Night off"}</p>
        <p className="muted">No dinner planned and nothing to buy.</p>
      </div>
      <button className="btn wide" onClick={() => run(() => api.nightOff(me, false), refresh)}>
        Plan dinner after all
      </button>
    </>
  );
}

function NightOff({ refresh }: { refresh: () => void }) {
  const { api, me, run } = useApp();
  return (
    <section className="section">
      <h2>Not cooking tonight?</h2>
      <div className="row">
        <button className="btn grow ghost" onClick={() => run(() => api.nightOff(me, true, "Eating out"), refresh)}>
          Eating out
        </button>
        <button className="btn grow ghost" onClick={() => run(() => api.nightOff(me, true, "Leftovers"), refresh)}>
          Leftovers
        </button>
      </div>
    </section>
  );
}

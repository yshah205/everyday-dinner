// The welcome tour: a few cards shown once per phone, right after someone picks their name.
// The phone remembers it has been seen (like it remembers who you are); the Family page can show it again.

import { useEffect, useRef, useState, type ReactNode } from "react";

interface Step {
  art: ReactNode;
  title: string;
  text: ReactNode;
}

const steps = (name: string): Step[] => [
  {
    art: <span className="tour-emoji">🍛</span>,
    title: `Hi ${name}!`,
    text: "This is how your family decides dinner together, every day, by 2 pm. It takes 30 seconds to learn.",
  },
  {
    art: (
      <div className="tour-swipe" aria-hidden="true">
        <span className="tour-no">👎</span>
        <div className="tour-card">Pav bhaji</div>
        <span className="tour-yes">👍</span>
      </div>
    ),
    title: "Swipe the dishes",
    text: (
      <>
        Swipe <strong>right</strong> if you'd happily eat it, <strong>left</strong> if not. Or tap 👍 and 👎. There are about 8
        cards a day.
      </>
    ),
  },
  {
    art: <span className="tour-emoji">👆</span>,
    title: "Tap a card for details",
    text: "See the recipe, how long it takes, and the calories and protein before you decide.",
  },
  {
    art: <span className="tour-emoji">🎉</span>,
    title: "How dinner gets picked",
    text: (
      <>
        If <strong>everyone</strong> says yes to the same dish, it's a match and dinner is decided. If not, at{" "}
        <strong>2 pm</strong> the dish with the most yeses wins.
      </>
    ),
  },
  {
    art: <span className="tour-emoji">🛒📔</span>,
    title: "Then cook and remember it",
    text: (
      <>
        <strong>Groceries</strong> shows what to buy. In the <strong>Diary</strong>, add a photo of what you ate. On the{" "}
        <strong>Family</strong> page you can add a Home Screen widget.
      </>
    ),
  },
];

export function Tour({ name, onDone }: { name: string; onDone: () => void }) {
  const all = steps(name);
  const [i, setI] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const startX = useRef<number | null>(null);
  const last = i === all.length - 1;
  const step = all[i];

  useEffect(() => next.current?.focus(), [i]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, all.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone, all.length]);

  return (
    <div
      className="tour"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-title"
      onPointerDown={(e) => (startX.current = e.clientX)}
      onPointerUp={(e) => {
        if (startX.current === null) return;
        const dx = e.clientX - startX.current;
        startX.current = null;
        if (dx < -50 && !last) setI(i + 1);
        if (dx > 50 && i > 0) setI(i - 1);
      }}
    >
      <button className="link quiet tour-skip" onClick={onDone}>
        Skip
      </button>
      <div className="tour-body" key={i}>
        <div className="tour-art">{step.art}</div>
        <h2 id="tour-title">{step.title}</h2>
        <p>{step.text}</p>
      </div>
      <div className="tour-dots" aria-label={`Step ${i + 1} of ${all.length}`}>
        {all.map((_, n) => (
          <span key={n} className={n === i ? "on" : ""} />
        ))}
      </div>
      <div className="tour-actions">
        {i > 0 && (
          <button className="btn" onClick={() => setI(i - 1)}>
            Back
          </button>
        )}
        <button ref={next} className="btn primary grow" onClick={() => (last ? onDone() : setI(i + 1))}>
          {last ? "Start swiping" : "Next"}
        </button>
      </div>
    </div>
  );
}

const tourKey = (token: string) => `ed:tour:${token}`;

/** Whether this phone has seen the tour, and ways to mark it seen or show it again. */
export function useTour(token: string): [boolean, () => void, () => void] {
  const [seen, setSeen] = useState(() => localStorage.getItem(tourKey(token)) === "1");
  const done = () => {
    localStorage.setItem(tourKey(token), "1");
    setSeen(true);
  };
  const again = () => {
    localStorage.removeItem(tourKey(token));
    setSeen(false);
  };
  return [seen, done, again];
}

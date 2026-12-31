import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, debugNow, LOCKED_EVENT, type Api } from "./api";
import { PinPad } from "./components/PinPad";
import { Tour, useTour } from "./components/Tour";
import { Diary } from "./pages/Diary";
import { Family } from "./pages/Family";
import { Groceries } from "./pages/Groceries";
import { RecipePage } from "./pages/Recipe";
import { Recipes } from "./pages/Recipes";
import { Tonight } from "./pages/Tonight";
import { WhoAreYou } from "./pages/WhoAreYou";
import { WidgetSetup } from "./pages/WidgetSetup";
import { navigate, useLive, useMe, usePath } from "./state";

interface Ctx {
  token: string;
  api: Api;
  me: string;
  setMe: (id: string | null) => void;
  /** Runs an action and shows its error, if any, as a short message. */
  run: (action: () => Promise<unknown>, after?: () => void) => Promise<boolean>;
  base: string;
  /** Shows the welcome tour again. */
  showTour: () => void;
}

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppCtx)!;

export function App() {
  const path = usePath();
  const match = /^\/h\/([^/]+)(\/.*)?$/.exec(path);
  if (!match) return <Landing />;
  return <FamilyApp key={match[1]} token={decodeURIComponent(match[1])} sub={match[2] ?? "/"} />;
}

/** The last family link opened on this phone, so the bare address (or a Home Screen icon) can go straight there. */
const LAST_FAMILY = "ed:last-family";

function Landing() {
  const last = localStorage.getItem(LAST_FAMILY);
  useEffect(() => {
    if (last) navigate(`/h/${encodeURIComponent(last)}`);
  }, [last]);
  if (last) return null;
  return (
    <main className="page landing">
      <h1>Everyday Dinner</h1>
      <p className="muted">Open your family's link to get started.</p>
      {import.meta.env.DEV && (
        <button className="btn primary" onClick={() => navigate("/h/dev-family")}>
          Open the test family
        </button>
      )}
    </main>
  );
}

function FamilyApp({ token, sub }: { token: string; sub: string }) {
  useEffect(() => localStorage.setItem(LAST_FAMILY, token), [token]);
  const client = useMemo(() => api(token), [token]);
  const [me, setMe] = useMe(token);
  const [toast, setToast] = useState<string | null>(null);
  const members = useLive(client.members, 60000);
  const [locked, setLocked] = useState(false);
  const [tourSeen, tourDone, showTour] = useTour(token);

  useEffect(() => {
    const lock = () => setLocked(true);
    window.addEventListener(LOCKED_EVENT, lock);
    client.access().then((a) => a.pinSet && !a.unlocked && lock(), () => {});
    return () => window.removeEventListener(LOCKED_EVENT, lock);
  }, [client]);

  /** Runs an action and shows any problem in a short message. Resolves false if it didn't work. */
  const run = useCallback(async (action: () => Promise<unknown>, after?: () => void): Promise<boolean> => {
    try {
      await action();
      after?.();
      return true;
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Something went wrong");
      setTimeout(() => setToast(null), 5000);
      return false;
    }
  }, []);

  if (locked) {
    return (
      <main className="page pin-page">
        <h1>Everyday Dinner</h1>
        <p className="muted">Enter the family PIN. You only need to do this once on this phone.</p>
        <PinPad
          onSubmit={async (pin) => {
            try {
              await client.unlock(pin);
            } catch (e) {
              return e instanceof Error ? e.message : "Something went wrong";
            }
            setLocked(false);
            members.refresh();
            return null;
          }}
        />
      </main>
    );
  }
  if (members.error && !members.data) {
    return (
      <main className="page">
        <h1>Family not found</h1>
        <p className="muted">Check the link and try again.</p>
      </main>
    );
  }
  if (!members.data) return <main className="page muted">Loading…</main>;
  const meValid = me && members.data.some((m) => m.id === me) ? me : null;
  if (!meValid) return <WhoAreYou members={members.data} onPick={setMe} />;

  const base = `/h/${encodeURIComponent(token)}`;
  const ctx: Ctx = { token, api: client, me: meValid, setMe, run, base, showTour };
  let page: ReactNode;
  let tab = "tonight";
  if (sub === "/groceries") {
    page = <Groceries />;
    tab = "groceries";
  } else if (sub === "/recipes") {
    page = <Recipes />;
    tab = "recipes";
  } else if (sub.startsWith("/recipe/")) {
    page = <RecipePage id={decodeURIComponent(sub.slice("/recipe/".length))} />;
    tab = "recipes";
  } else if (sub === "/diary") {
    page = <Diary />;
    tab = "diary";
  } else if (sub === "/widget") {
    page = <WidgetSetup />;
    tab = "family";
  } else if (sub === "/family") {
    page = <Family onSaved={members.refresh} />;
    tab = "family";
  } else {
    page = <Tonight />;
  }

  return (
    <AppCtx.Provider value={ctx}>
      {debugNow && <div className="debug-bar">Test clock: {new Date(debugNow).toLocaleString()}</div>}
      <main className="page">{page}</main>
      {toast && (
        <div className="toast" role="alert">
          {toast}
        </div>
      )}
      {!tourSeen && (
        <Tour
          name={members.data.find((m) => m.id === meValid)?.name ?? ""}
          onDone={() => {
            tourDone();
            navigate(base);
          }}
        />
      )}
      <nav className="tabs" aria-label="Sections">
        <Tab id="tonight" label="Home" to={base} current={tab} icon="🏠" />
        <Tab id="diary" label="Diary" to={`${base}/diary`} current={tab} icon="📔" />
        <Tab id="groceries" label="Groceries" to={`${base}/groceries`} current={tab} icon="🛒" />
        <Tab id="recipes" label="Recipes" to={`${base}/recipes`} current={tab} icon="📖" />
        <Tab id="family" label="Family" to={`${base}/family`} current={tab} icon="👪" />
      </nav>
    </AppCtx.Provider>
  );
}

function Tab({ id, label, to, current, icon }: { id: string; label: string; to: string; current: string; icon: string }) {
  return (
    <button className={`tab ${current === id ? "active" : ""}`} aria-current={current === id ? "page" : undefined} onClick={() => navigate(to)}>
      <span aria-hidden="true">{icon}</span>
      {label}
    </button>
  );
}

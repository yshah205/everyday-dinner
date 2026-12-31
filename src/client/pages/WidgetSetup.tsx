// How to put the Everyday Dinner widget on an iPhone home screen, using the free Scriptable app.
// The loader shown here is pasted once; it downloads the real widget from the server on every
// refresh, so later design changes reach every phone without pasting again.

import { useState } from "react";
import { useApp } from "../App";
import { useLive } from "../state";

export function WidgetSetup() {
  const { api, token, me, run } = useApp();
  const { data: members } = useLive(api.members, 60000);
  const { data: access } = useLive(api.widgetKey, 3600000);
  const [copied, setCopied] = useState(false);
  const name = members?.find((m) => m.id === me)?.name ?? "";
  const code = loaderCode(location.origin, token, access?.key ?? null);

  const copy = () =>
    run(async () => {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });

  return (
    <>
      <button className="link quiet" onClick={() => history.back()}>
        ‹ Family
      </button>
      <h1>Home Screen widget</h1>
      <p className="muted">
        See tonight's dinner without opening anything: whose turn it is to swipe, the dish once it's decided, and what to buy.
        Tap it to open the app. It uses the free Scriptable app (iPhone only).
      </p>

      <ol className="steps card">
        <li>
          Install <a href="https://apps.apple.com/app/scriptable/id1405459188">Scriptable</a> from the App Store (free).
        </li>
        <li>
          <button className="btn primary wide" onClick={copy} disabled={!access}>
            {copied ? "Copied ✓" : "Copy the widget code"}
          </button>
        </li>
        <li>
          Open Scriptable, tap <strong>+</strong>, paste, and name it <strong>Dinner</strong>.
        </li>
        <li>
          On the Home Screen, press and hold, tap <strong>Edit → Add Widget</strong>, choose <strong>Scriptable</strong> and a size.
        </li>
        <li>
          Press and hold the new widget, tap <strong>Edit Widget</strong>, set <strong>Script</strong> to Dinner, and type{" "}
          <strong>{name || "your name"}</strong> in <strong>Parameter</strong>. That's how it knows when it's your turn.
        </li>
      </ol>

      <p className="muted small">
        Do this once per phone. After that it updates by itself. iPhone refreshes widgets every 15 minutes or so, so the app is
        always more up to date than the widget. Works for Lock Screen widgets too. The code holds this family's key, so
        only paste it on family phones. If the family PIN changes, copy the code again.
      </p>

      <details className="card">
        <summary className="small">See the code</summary>
        <pre className="code">{code}</pre>
      </details>
    </>
  );
}

/** The small script pasted into Scriptable. Keep it short: everything else comes from the server. */
export function loaderCode(origin: string, token: string, key: string | null): string {
  return `// Everyday Dinner widget. Paste once into Scriptable; it updates itself.
// In Edit Widget, put your name in Parameter so it knows when it's your turn.
const BASE = ${JSON.stringify(origin)};
const FAMILY = ${JSON.stringify(token)};
const KEY = ${JSON.stringify(key ?? "")}; // lets the widget in without the family PIN

const fm = FileManager.local();
const file = fm.joinPath(fm.documentsDirectory(), "everyday-dinner-widget.js");
try {
  const req = new Request(BASE + "/widget/dinner.js");
  req.timeoutInterval = 15;
  const code = await req.loadString();
  if (code.includes("module.exports")) fm.writeString(file, code);
} catch (e) {}

let widget;
if (fm.fileExists(file)) {
  const render = importModule(file);
  widget = await render({ base: BASE, token: FAMILY, member: args.widgetParameter || "", key: KEY });
} else {
  widget = new ListWidget();
  widget.addText("Can't reach Everyday Dinner. It will try again soon.");
}
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
`;
}

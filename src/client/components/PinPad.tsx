// A 4-digit number pad. Used to unlock a new phone and to change the family PIN.
// It sends the PIN as soon as the 4th digit is tapped; a wrong PIN shakes and clears.

import { useState } from "react";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

export function PinPad({ onSubmit, initialError = null }: { onSubmit: (pin: string) => Promise<string | null>; initialError?: string | null }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);

  const press = async (key: string) => {
    if (busy) return;
    if (key === "⌫") return setPin((p) => p.slice(0, -1));
    const next = (pin + key).slice(0, 4);
    setPin(next);
    setError(null);
    if (next.length < 4) return;
    setBusy(true);
    const problem = await onSubmit(next);
    setBusy(false);
    if (problem) {
      setError(problem);
      setPin("");
    }
  };

  return (
    <div className="pinpad">
      <div className={`pin-dots ${error ? "shake" : ""}`} aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i < pin.length ? "on" : ""} />
        ))}
      </div>
      <p className="pin-error" role="alert">
        {error ?? " "}
      </p>
      <div className="pin-keys">
        {KEYS.map((k, i) =>
          k ? (
            <button key={i} className="pin-key" onClick={() => press(k)} aria-label={k === "⌫" ? "Delete" : k}>
              {k}
            </button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
    </div>
  );
}

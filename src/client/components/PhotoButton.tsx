// "📸 Add a photo": opens the camera (or photo library), shrinks the picture on the phone so it
// is small enough to store for free (about 150 KB), then uploads it for that day.

import { useRef, useState } from "react";
import { useApp } from "../App";

const MAX_SIDE = 1080;
const TARGET_BYTES = 350_000;

export function PhotoButton({ date, label, className = "btn", onDone }: { date: string; label: string; className?: string; onDone: () => Promise<void> }) {
  const { api, me, run } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const picked = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    await run(
      async () => api.addPhoto(me, date, await shrink(file)),
      onDone,
    );
    setBusy(false);
    if (input.current) input.current.value = "";
  };

  return (
    <>
      <button className={className} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Saving photo…" : label}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => picked(e.target.files?.[0])}
      />
    </>
  );
}

/** Resizes to at most 1080 px on the long side and saves as JPEG, lowering quality until it's small. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.8, 0.7, 0.6, 0.5, 0.4]) {
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", quality));
    if (blob && blob.size <= TARGET_BYTES) return blob;
  }
  throw new Error("That photo is too big to save. Try another one.");
}

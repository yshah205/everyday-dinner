// A dish's picture: the family's own photo if there is one, else the starter photo,
// else the dish's emoji on a warm background. Used everywhere a dish is shown.

import { DISH_PHOTOS } from "../../shared/dish-photos";

type Props = {
  id: string;
  emoji: string;
  name: string;
  /** A family photo URL for this particular day, if someone took one. */
  photo?: string | null;
  className?: string;
};

export function dishPhotoUrl(id: string): string | null {
  return DISH_PHOTOS[id] ? `/dishes/${id}.jpg` : null;
}

export function DishPhoto({ id, emoji, name, photo, className = "" }: Props) {
  const src = photo ?? dishPhotoUrl(id);
  if (!src) {
    return (
      <span className={`dish-photo fallback ${className}`} role="img" aria-label={name}>
        <span aria-hidden="true">{emoji}</span>
      </span>
    );
  }
  return <img className={`dish-photo ${className}`} src={src} alt={name} loading="lazy" decoding="async" />;
}

/** "Photo: Jane Doe · CC BY-SA 4.0" with a link to where it came from. Empty for family photos. */
export function PhotoCredit({ id }: { id: string }) {
  const c = DISH_PHOTOS[id];
  if (!c) return null;
  return (
    <p className="photo-credit">
      Photo:{" "}
      <a href={c.source} target="_blank" rel="noreferrer">
        {c.artist || "Wikimedia Commons"}
      </a>{" "}
      · {c.license}
    </p>
  );
}

// Everyday Dinner: the home-screen widget, for the free Scriptable app on iPhone.
// The small loader on each phone downloads this file on every refresh, so changing it here
// updates the widget on every phone. It must stay plain JavaScript (Scriptable runs it as is).
//
// Shows, by time of day:
//   while choosing: whose turn it is to swipe, "3 of 5 have swiped", the dish leading so far
//   once decided:   tonight's dish with its photo, time, macros and what's left to buy
//   a night off:    "Eating out" and the like
// Tapping opens the family page. On the medium and large sizes, the shopping list opens Groceries.

const INK = Color.dynamic(new Color("#22180f"), new Color("#f6efe6"));
const MUTED = Color.dynamic(new Color("#75685a"), new Color("#b9ab9a"));
const CHILLI = Color.dynamic(new Color("#c2410c"), new Color("#fb8a4c"));
const BG = Color.dynamic(new Color("#fbf6ee"), new Color("#1f1812"));
const CARD = Color.dynamic(new Color("#ffffff"), new Color("#2c231b"));
const GREEN = Color.dynamic(new Color("#2f6b4f"), new Color("#7cc8a1"));
const WHITE = Color.white();

const round = (size, weight) =>
  weight === "bold" ? Font.boldRoundedSystemFont(size) : weight === "semi" ? Font.semiboldRoundedSystemFont(size) : Font.mediumRoundedSystemFont(size);

module.exports = async function render({ base, token, member, key }) {
  const family = config.widgetFamily || "medium";
  const { data, offline, locked } = await load(base, token, member, key);
  imageKey = key;
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000); // iOS decides exactly when
  if (!data) {
    if (family.startsWith("accessory")) {
      w.addText(family === "accessoryCircular" ? "🍛 ?" : locked ? "🍛 Copy code again" : "🍛 Offline");
      return w;
    }
    if (locked) {
      w.url = `${base}/h/${encodeURIComponent(token)}/widget`;
      return problem(w, family, "Widget needs the family PIN", "Open the app: Family, Home Screen widget, copy the code again.");
    }
    return problem(w, family, "Can't reach Everyday Dinner", "Check your internet. It will try again soon.");
  }
  w.url = data.dish ? data.dish.recipeUrl : data.url;
  if (family === "accessoryInline") return inline(w, data);
  if (family === "accessoryCircular") return circular(w, data);
  if (family === "accessoryRectangular") return rectangular(w, data);

  if (data.phase === "locked" && data.dish) await decided(w, data, family);
  else if (data.phase === "off") nightOff(w, data, family);
  else await choosing(w, data, family);

  if (offline) {
    w.addSpacer(2);
    small(w.addText("Offline · showing the last update"), 10, MUTED);
  }
  return w;
};

// ---- Data: fetch, and keep the last good copy for when the phone is offline ----

/** The family key (from the loader), sent so the server lets the widget in without the PIN. */
const withKey = (req, key) => {
  if (key) req.headers = { "x-family-key": key };
  return req;
};
let imageKey = "";

async function load(base, token, member, key) {
  const fm = FileManager.local();
  const cache = fm.joinPath(fm.cacheDirectory(), "everyday-dinner-widget.json");
  const url = `${base}/api/h/${encodeURIComponent(token)}/widget${member ? `?member=${encodeURIComponent(member.trim())}` : ""}`;
  try {
    const req = withKey(new Request(url), key);
    req.timeoutInterval = 15;
    const data = await req.loadJSON();
    if (req.response && req.response.statusCode === 401) {
      if (fm.fileExists(cache)) fm.remove(cache); // don't keep showing the family's dinner to a phone without the key
      return { data: null, offline: false, locked: true };
    }
    if (!data || !data.phase) throw new Error("bad reply");
    fm.writeString(cache, JSON.stringify(data));
    return { data, offline: false };
  } catch (e) {
    if (fm.fileExists(cache)) return { data: JSON.parse(fm.readString(cache)), offline: true };
    return { data: null, offline: true };
  }
}

async function image(url) {
  if (!url) return null;
  try {
    const req = withKey(new Request(url), url.includes("/api/") ? imageKey : "");
    req.timeoutInterval = 15;
    return await req.loadImage();
  } catch (e) {
    return null;
  }
}

// ---- Tonight is decided ----

async function decided(w, d, family) {
  const dish = d.dish;
  const photo = await image(dish.photo);
  const facts = [`${dish.totalMin} min`, dish.macros ? `${dish.macros.kcal} kcal` : null].filter(Boolean).join(" · ");

  if (family === "small") {
    // The photo fills the widget, darkened at the bottom so the name is readable.
    w.setPadding(12, 12, 12, 12);
    if (photo) w.backgroundImage = shade(photo, 340, 340);
    else w.backgroundColor = CHILLI;
    tag(w, dish.matched ? "IT'S A MATCH 💛" : "TONIGHT");
    w.addSpacer();
    big(w.addText(dish.name), 17, WHITE, 3);
    w.addSpacer(2);
    small(w.addText(facts), 12, WHITE, 0.9);
    return;
  }

  w.backgroundColor = BG;
  w.setPadding(12, 12, 12, 14);
  const row = w.addStack();
  row.layoutHorizontally();
  row.topAlignContent();
  const side = family === "large" ? 120 : 112;
  if (photo) {
    const img = row.addImage(photo);
    img.imageSize = new Size(side, side);
    img.cornerRadius = 18;
    img.applyFillingContentMode();
  } else {
    const box = row.addStack();
    box.size = new Size(side, side);
    box.cornerRadius = 18;
    box.backgroundColor = CARD;
    box.centerAlignContent();
    box.addText(dish.emoji).font = Font.systemFont(48);
  }
  row.addSpacer(12);
  const col = row.addStack();
  col.layoutVertically();
  label(col, dish.matched ? "IT'S A MATCH 💛" : "TONIGHT");
  col.addSpacer(2);
  big(col.addText(dish.name), family === "large" ? 22 : 18, INK, 2);
  col.addSpacer(3);
  small(col.addText(`${dish.totalMin} min · ${dish.difficulty}`), 12, MUTED);
  if (dish.macros) {
    col.addSpacer(4);
    const m = dish.macros;
    const t = col.addText(`🔥 ${m.kcal} kcal · ${m.protein}g protein`);
    small(t, 12, CHILLI);
    t.font = round(12, "semi");
  }
  col.addSpacer();
  shopping(col, d, family === "large" ? 1 : 2);

  if (family === "large") {
    w.addSpacer(12);
    if (dish.macros) macroRow(w, dish.macros);
    w.addSpacer(12);
    shoppingList(w, d);
    w.addSpacer();
  }
}

function shopping(stack, d, max) {
  const s = stack.addStack();
  s.url = d.groceriesUrl;
  const n = d.missing.length;
  const text = n === 0 ? "🛒 Nothing to buy" : `🛒 ${n} to buy: ${d.missing.slice(0, max).join(", ")}${n > max ? "…" : ""}`;
  small(s.addText(text), 12, n === 0 ? GREEN : INK, 1, 2);
}

function shoppingList(w, d) {
  const box = w.addStack();
  box.layoutVertically();
  box.url = d.groceriesUrl;
  label(box, d.missing.length ? `TO BUY (${d.missing.length})` : "TO BUY");
  box.addSpacer(4);
  if (d.missing.length === 0) small(box.addText("Nothing, you have everything ✓"), 13, GREEN);
  for (const item of d.missing.slice(0, 6)) small(box.addText(`○ ${item}`), 13, INK);
  if (d.missing.length > 6) small(box.addText(`+ ${d.missing.length - 6} more`), 12, MUTED);
}

function macroRow(w, m) {
  const r = w.addStack();
  r.layoutHorizontally();
  r.backgroundColor = CARD;
  r.cornerRadius = 14;
  r.setPadding(8, 10, 8, 10);
  const cells = [
    [`${m.kcal}`, "kcal"],
    [`${m.protein}g`, "protein"],
    [`${m.carbs}g`, "carbs"],
    [`${m.fat}g`, "fat"],
  ];
  cells.forEach(([v, k]) => {
    const c = r.addStack();
    c.layoutVertically();
    c.size = new Size(72, 0); // fixed width, so the four sit evenly across
    const a = c.addStack();
    a.addSpacer();
    big(a.addText(v), 17, INK);
    a.addSpacer();
    const b = c.addStack();
    b.addSpacer();
    small(b.addText(k), 11, MUTED);
    b.addSpacer();
  });
}

// ---- Still choosing ----

async function choosing(w, d, family) {
  w.backgroundColor = BG;
  w.setPadding(14, 14, 14, 14);
  const myTurn = d.me && !d.me.done;
  const head = myTurn ? `Your turn, ${d.me.name}` : d.me && d.me.done ? "You've swiped ✓" : "Dinner tonight";

  if (family === "small") {
    label(w, "🍛 TONIGHT");
    w.addSpacer(6);
    big(w.addText(myTurn ? `${d.me.cardsLeft} cards to swipe` : head), 17, myTurn ? CHILLI : INK, 2);
    w.addSpacer();
    progress(w, d);
    w.addSpacer(4);
    small(w.addText(d.decideAt ? `Decides at ${clockText(d.decideAt)}` : d.leader ? `Leading: ${d.leader.name}` : `${d.swiped} of ${d.family} have swiped`), 11, MUTED, 1, 2);
    return;
  }

  const row = w.addStack();
  row.layoutHorizontally();
  const col = row.addStack();
  col.layoutVertically();
  label(col, "🍛 TONIGHT");
  col.addSpacer(4);
  big(col.addText(head), family === "large" ? 22 : 19, myTurn ? CHILLI : INK, 1);
  col.addSpacer(2);
  small(col.addText(myTurn ? `${d.me.cardsLeft} dish cards waiting for you` : "Still choosing dinner"), 12, MUTED);
  col.addSpacer();
  progress(col, d);
  col.addSpacer(4);
  const waitLine = d.waiting.length ? `Waiting on ${names(d.waiting)}` : "Everyone's in";
  small(col.addText(d.decideAt ? `${waitLine} · decides at ${clockText(d.decideAt)}` : waitLine), 12, MUTED, 1, 2);

  if (d.leader) {
    row.addSpacer(10);
    const lead = row.addStack();
    lead.layoutVertically();
    lead.size = new Size(96, 0);
    const pic = await image(d.leader.photo);
    if (pic) {
      const img = lead.addImage(pic);
      img.imageSize = new Size(96, 70);
      img.cornerRadius = 12;
      img.applyFillingContentMode();
    }
    lead.addSpacer(4);
    small(lead.addText(`Leading · ${d.leader.yes} 👍`), 10, MUTED);
    big(lead.addText(d.leader.name), 12, INK, 2);
  }

  if (family === "large" && d.cards.length) {
    w.addSpacer(14);
    label(w, `TONIGHT'S ${d.cards.length} CARDS`);
    w.addSpacer(6);
    const shown = d.cards.slice(0, 8);
    const pics = await Promise.all(shown.map((c) => image(c.photo)));
    for (let r = 0; r < 2; r++) {
      const line = w.addStack();
      line.layoutHorizontally();
      for (let i = r * 4; i < Math.min(shown.length, r * 4 + 4); i++) {
        if (i % 4) line.addSpacer(6);
        thumb(line, shown[i], pics[i]);
      }
      w.addSpacer(6);
    }
    w.addSpacer();
  }
}

/** One small card: photo (or emoji), its name, and its yeses so far. */
function thumb(stack, card, pic) {
  const s = stack.addStack();
  s.layoutVertically();
  s.size = new Size(70, 0);
  if (pic) {
    const img = s.addImage(pic);
    img.imageSize = new Size(70, 52);
    img.cornerRadius = 10;
    img.applyFillingContentMode();
  } else {
    const box = s.addStack();
    box.size = new Size(70, 52);
    box.cornerRadius = 10;
    box.backgroundColor = CARD;
    box.centerAlignContent();
    box.addText(card.emoji).font = Font.systemFont(24);
  }
  s.addSpacer(2);
  small(s.addText(card.yes ? `👍 ${card.yes} · ${card.name}` : card.name), 10, card.yes ? INK : MUTED, 1, 1);
}

/** Five little dots: filled for each person who has finished swiping. */
function progress(stack, d) {
  const r = stack.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  for (let i = 0; i < d.family; i++) {
    const dot = r.addStack();
    dot.size = new Size(12, 12);
    dot.cornerRadius = 6;
    dot.backgroundColor = i < d.swiped ? CHILLI : new Color("#c2410c", 0.18);
    r.addSpacer(4);
  }
  r.addSpacer(2);
  small(r.addText(`${d.swiped} of ${d.family}`), 12, INK);
}

// ---- Night off ----

function nightOff(w, d, family) {
  w.backgroundColor = BG;
  w.setPadding(14, 14, 14, 14);
  label(w, "TONIGHT");
  w.addSpacer();
  const mark = d.offReason === "Eating out" ? "🍴" : d.offReason === "Leftovers" ? "🫙" : "🌙";
  w.addText(mark).font = Font.systemFont(family === "small" ? 34 : 40);
  w.addSpacer(4);
  big(w.addText(d.offReason), family === "small" ? 18 : 22, INK, 1);
  small(w.addText("No cooking tonight"), 12, MUTED);
  w.addSpacer();
}

// ---- Lock Screen sizes ----

function inline(w, d) {
  const text =
    d.phase === "locked" && d.dish
      ? `🍛 ${d.dish.name}`
      : d.phase === "off"
        ? `🍴 ${d.offReason}`
        : d.me && !d.me.done
          ? `🍛 Your turn to swipe`
          : `🍛 ${d.swiped} of ${d.family} have swiped`;
  w.addText(text);
  return w;
}

function circular(w, d) {
  w.addAccessoryWidgetBackground = true;
  const t = w.addText(d.phase === "locked" ? "🍛" : d.phase === "off" ? "🍴" : `${d.swiped}/${d.family}`);
  t.font = round(d.phase === "voting" ? 15 : 22, "bold");
  t.centerAlignText();
  return w;
}

function rectangular(w, d) {
  const top = w.addText(d.phase === "locked" ? "Tonight" : d.phase === "off" ? "Tonight" : "Dinner vote");
  top.font = round(12, "semi");
  top.textOpacity = 0.8;
  const main = w.addText(
    d.phase === "locked" && d.dish ? d.dish.name : d.phase === "off" ? d.offReason : d.me && !d.me.done ? "Your turn to swipe" : `${d.swiped} of ${d.family} swiped`,
  );
  main.font = round(15, "bold");
  main.lineLimit = 2;
  return w;
}

// ---- Small helpers ----

function problem(w, family, title, detail) {
  w.backgroundColor = BG;
  w.setPadding(14, 14, 14, 14);
  big(w.addText(title), family === "small" ? 14 : 16, INK, 2);
  w.addSpacer(4);
  small(w.addText(detail), 11, MUTED, 1, 3);
  return w;
}

function label(stack, text) {
  const t = stack.addText(text);
  t.font = round(11, "bold");
  t.textColor = CHILLI;
  t.lineLimit = 1;
}

function tag(stack, text) {
  const s = stack.addStack();
  s.backgroundColor = new Color("#ffffff", 0.9);
  s.cornerRadius = 8;
  s.setPadding(3, 7, 3, 7);
  const t = s.addText(text);
  t.font = round(10, "bold");
  t.textColor = new Color("#9a3412");
}

function big(t, size, color, lines) {
  t.font = round(size, "bold");
  t.textColor = color;
  t.lineLimit = lines || 1;
  t.minimumScaleFactor = 0.75;
  return t;
}

function small(t, size, color, opacity, lines) {
  t.font = round(size, "medium");
  t.textColor = color;
  if (opacity !== undefined) t.textOpacity = opacity;
  t.lineLimit = lines || 1;
  t.minimumScaleFactor = 0.85;
  return t;
}

/** "16:00" → "4 pm". */
function clockText(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

function names(list) {
  if (list.length <= 2) return list.join(" and ");
  return `${list.slice(0, 2).join(", ")} +${list.length - 2}`;
}

/** The dish photo cropped to fill, with a dark fade at the bottom for white text. */
function shade(photo, width, height) {
  const ctx = new DrawContext();
  ctx.size = new Size(width, height);
  ctx.opaque = true;
  ctx.respectScreenScale = true;
  const scale = Math.max(width / photo.size.width, height / photo.size.height);
  const pw = photo.size.width * scale;
  const ph = photo.size.height * scale;
  ctx.drawImageInRect(photo, new Rect((width - pw) / 2, (height - ph) / 2, pw, ph));
  const steps = 24;
  for (let i = 0; i < steps; i++) {
    const y = height * 0.35 + ((height * 0.65) / steps) * i;
    ctx.setFillColor(new Color("#000000", 0.035 + 0.03 * (i / steps)));
    ctx.fillRect(new Rect(0, y, width, height));
  }
  ctx.setFillColor(new Color("#000000", 0.12));
  ctx.fillRect(new Rect(0, 0, width, height * 0.3));
  return ctx.getImage();
}

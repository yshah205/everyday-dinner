# What the app remembers, and where

## In the family's database (Cloudflare D1), shared by every phone

| What | Kept for |
|---|---|
| Family settings: time zone, the PIN (scrambled, never the digits), the widget key | Always |
| Each person: name, allergies, foods they don't eat, dislikes | Until changed on the Family page |
| Dishes, and which ones are never suggested | Always |
| Each day's plan: its cards, what was decided and why, or a night off | Always (it is the Diary) |
| Swipes (yes/no per person per card) and votes ("Suggest for tonight") | Always, per day |
| Grocery ticks | Per day |
| Ratings of last night's dinner | Always |
| Dinner photos | Always, until replaced or removed |

Everything that matters to the family lives here, so a lost or new phone loses nothing.

## On each phone only

| What | Why it isn't shared | If it's lost |
|---|---|---|
| The PIN being remembered (a cookie, renewed each time the app opens, lasts a year) | It's per phone by design | Enter the PIN again |
| Which person this phone is | Each phone belongs to one person | Pick your name again |
| The welcome tour was seen | Per phone by design | The tour shows once more |
| The last family link opened | So the bare address and Home Screen icon go straight in | Open the family link once |
| Your place in today's cards: "Change my answers", the current card, undo | Only matters for the next few minutes | You start the cards from your first unanswered one |

A Home Screen icon on an iPhone may keep its own copy of these, separate from Safari. If so, the first time
it opens it asks for the PIN and your name once.

## Not kept

- Nothing learns from swipes over time yet. Each day's swipes are stored, but suggestions don't use
  them. A separate plan for that is still to come.
- No tracking, analytics or ads. The page tells search engines not to list it.

# Click-test results

Run against [user-stories.md](user-stories.md) at iPhone 12 Pro size (390×844), locally, with a fresh family
and a test clock. The other family members' phones were simulated through the server.

**Result: 50 tried. 43 passed first time; 7 failed and were fixed, then passed.**

## Failed, then fixed

| # | What went wrong | Fix |
|---|---|---|
| 5 | The tour said "about 8 cards a day" | Now "Each day starts with 4 dishes" |
| 8 | A Home Screen icon opened a dead-end page ("Open your family's link") with no way in | The icon opens the page it was added from; the bare address goes to this phone's family |
| 17 | While changing answers, cards didn't show what you said before | Each card shows "You said yes 👍 before" or "no 👎"; a "Done changing answers" button lets you stop partway |
| 22 | A dish you suggested could be missing from Home on a tie (only the top 3 showed) | Home shows the top 5 |
| 36 | "Never suggest" could not be undone, and the dish page didn't say it was switched off | The dish page says "This dish is never suggested" with "Suggest it again"; Recipes lists these dishes at the bottom |
| 42 | A person's summary started in lower case ("doesn't eat egg") | Capitalised |
| 48 | With no internet, a swipe looked saved but wasn't, with a technical "Failed to fetch" message | The card comes back and the message says "No internet connection, so that didn't save. Try again when you're back online." |

## Passed

1–4, 6, 7, 9–16, 18–21, 23–35, 37–41, 43–47, 49, 50.

- **26 (decides at 2 pm):** the schedule is off when running locally, so this is covered by the automatic
  tests "the 2 pm deadline" instead.
- **8 (Home Screen):** checked in the app's settings and by opening the bare address; it still needs a
  try on a real iPhone.

## Noted for the wording review (Phase 5)

- "Nobody has said yes… Try 'None of these' below" names a button that doesn't exist ("Show me 3 more dishes").
- After the last card there are two sets of moods: "Not feeling any of these?" and "None of these / not cooking".
- "Tie broken by the higher-ranked suggestion" is jargon.
- Ingredient amounts read "1 bunches", "1 lemons", "1 cans".
- Changing the PIN asks for the current PIN, then the new one, and only then says the current one was wrong.
- "Change dinner" acts at once, with no "are you sure?", for the whole family.
- A third "show more" just hides the button, without saying why.

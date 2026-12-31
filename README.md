<img src="assets/icon.svg" width="64" height="64" alt="">

# Everyday Dinner

A small web app that ends the daily "what's for dinner?" conversation for a family. It's built for a vegetarian Indian household of five, but the menu and the people are just data.

Open it on your phone (no app to install) and you'll see:

- **Swipe to vote.** Each person swipes through about 8 dish cards. Everyone says yes to the same dish and it's a match. Otherwise, at 2 pm the dish with the most yeses wins.
- **Smart suggestions.** Dishes are ranked by what the family likes and what's in the pantry. Dishes eaten recently rank lower. Allergies and diets always rule a dish out, and dislikes make it less likely.
- **Macros on every card.** Calories, protein, carbs and fat for each serving, worked out from the ingredients.
- **Grocery list** for the dish that wins.
- **Family photo diary.** A calendar of what you ate, with photos.
- **Home Screen widget** for iPhone, made with the free [Scriptable](https://scriptable.app) app. It shows whose turn it is to swipe, then tonight's dish. It updates itself.
- **Family PIN.** Each phone enters it once. The PIN is stored only as a salted hash.

## Stack

Built to run for $0 a month:

- [Cloudflare Workers](https://workers.cloudflare.com) with the [Hono](https://hono.dev) web framework, and D1 (SQLite) for storage
- React 19 and Vite, with View Transitions for smooth page changes
- TypeScript throughout, and Vitest for the API tests

## Run it locally

```sh
nvm use            # Node 22
npm install
npm run dev        # then open the address it prints, and tap "Open the test family"
npm run check      # typecheck, tests and build
```

The test family's people come from `src/worker/seed-data.ts`. To use real names without committing them, put them in `src/worker/family.local.ts` (see the note in `seed-data.ts`). That file is git-ignored.

## Credits

Dish photos are from Wikimedia Commons under licences that allow reuse. Each photo's credit is shown on its recipe page and listed in `src/shared/dish-photos.ts`.

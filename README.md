# Bell Blitz

A fast-paced card game built with [Bun](https://bun.com), React, and Tailwind CSS.

## How it works

- A deck of fruit cards is dealt one card at a time into 6 player slots.
- Each card shows a fruit (`apple`, `avocado`, `banana`, or `grape`) and a count (`1`–`5`).
- The goal is to spot when the visible cards form a valid "bell" total: exactly **5 of the same fruit** across the table.
- Ring in with your answer as fast as you can — your reaction time is shown for each round.

## Controls

| Key                       | Action                                 |
| ------------------------- | -------------------------------------- |
| `Arrow Up` / `Arrow Down` | Reveal the next card                   |
| `Arrow Right`             | Bell: "Yes" (there is a total of 5)    |
| `Arrow Left`              | Bell: "No" (there is no total of 5)    |
| `S`                       | Open the Statistics dashboard          |
| `Escape`                  | Close Statistics, Settings, or History |

Arrow keys are disabled while the Statistics dashboard, Settings modal, or mobile History sheet is open, so navigating tabs, sliders, and dialogs never deals cards or rings the bell by accident.

## Statistics & training dashboard

Open Statistics with `S`, the **Stats** button (desktop sidebar, mobile top bar, or History sheet), or **Finish** in the History panel. All stats are derived from a raw log of card-level events (`timestamp`, `visibleCards`, `validOpportunity`, `triggerFruits`, `userPressed`, `reactionTime`, `correct`, plus `id` and `slotIndex`) stored outside the game engine, so new metrics can be added without changing gameplay.

The dashboard has three tabs:

- **Overview** — Average reaction time (correct decisions), hit rate, false alarms, missed opportunities, total cards played, valid bell opportunities, correct rejections, overall decision accuracy, personal best reaction time, a secondary 0–100 performance score (weighted toward balanced accuracy with accuracy-gated speed and consistency bonuses), and "what to practise next" insights and goals.
- **Breakdown** — Fruit recognition matrix (`apple`, `avocado`, `banana`, `grape`), confusion matrix (exactly five / not five × bell / skip) with outcome rates, correct reaction-time histogram (`Under 250 ms`, `250–350 ms`, `350–450 ms`, `450–550 ms`, `Over 550 ms`) with median and standard deviation, and situation difficulty by cards visible, fruit types visible, and simultaneous trigger fruits.
- **Progress** — Line charts across completed sessions for average reaction time, hit rate, false alarm rate, and session score; personal bests (session-average bests require ≥ 10 answered cards); and comparisons against the previous session, last 7 sessions, all-time average, or first session.

Scope data to the **live current session**, **last 7 sessions**, **all completed sessions**, or **any individual session**.

### Session lifecycle & persistence

- Sessions and stats persist in `localStorage` under `bell-blitz:stats:v1`.
- **Finish** (History panel) archives the current session to storage and immediately opens its post-session Overview, then deals a fresh board for a new session.
- Reloading or closing the browser mid-session does not lose progress: any unfinished active session is automatically archived (idempotently, safe under React StrictMode) the next time the app loads.
- Up to 500 session summaries are kept; full raw event logs are retained on the 25 most recent sessions (older sessions keep exact pooled counts, rates, means, and standard deviations). If storage quota is exceeded, raw event logs are pruned before summaries.
- **Export JSON** in the Statistics header downloads all saved sessions (and current live events) as a JSON file.

## Settings

Open Settings with the gear button in the desktop History sidebar, mobile top bar, or mobile History sheet. It has a single **Sound volume** slider (0–100%) that controls the correct and wrong sound effects; sliding to 0% silences them. The value persists in `localStorage` under `bell-blitz:settings:v1` and defaults to 100%.

## Getting started

Install dependencies:

```bash
bun install
```

Start the development server:

```bash
bun dev
```

Build for production:

```bash
bun run build
```

Run the production server:

```bash
bun start
```

## PWA

`bun run build` copies `public/` into `dist/`, adds PWA `<link>` tags to `dist/index.html`, and generates `dist/sw.js` with Workbox (`generateSW`), precaching the app shell, audio, manifest, and icons for offline play. The service worker is only registered in production builds.

Replace the placeholder icons in `public/icons/` (generated from `placehold.co`) and update `public/manifest.json` if you change filenames or add densities:

| File                    | Size    | Purpose                    |
| ----------------------- | ------- | -------------------------- |
| `icon-192.png`          | 192×192 | Manifest & browser favicon |
| `icon-512.png`          | 512×512 | Manifest (install prompt)  |
| `icon-maskable-512.png` | 512×512 | Manifest maskable icon     |
| `apple-touch-icon.png`  | 180×180 | iOS home screen icon       |

## Scripts

- `bun dev` – start the dev server with hot reload
- `bun run build` – build the app
- `bun start` – run the production server
- `bun run typecheck` – type check the project
- `bun test` – run unit tests for the statistics engine, storage, and insights
- `bun run ci` – format, type check, and lint

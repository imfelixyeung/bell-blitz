# Bell Blitz

A fast-paced card game built with [Bun](https://bun.com), React, and Tailwind CSS.

## How it works

- A deck of fruit cards is dealt one card at a time into 6 player slots.
- Each card shows a fruit (`apple`, `avocado`, `banana`, or `grape`) and a count (`1`–`5`).
- The goal is to spot when the visible cards form a valid "bell" total: exactly **5 of the same fruit** across the table.
- Ring in with your answer as fast as you can — your reaction time is shown for each round.

## Controls

| Key                       | Action                              |
| ------------------------- | ----------------------------------- |
| `Arrow Up` / `Arrow Down` | Reveal the next card                |
| `Arrow Right`             | Bell: "Yes" (there is a total of 5) |
| `Arrow Left`              | Bell: "No" (there is no total of 5) |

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
- `bun run ci` – format, type check, and lint

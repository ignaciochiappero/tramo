# Tramo promo video

A silent promo of Tramo in Spanish and English, made with [Remotion](https://www.remotion.dev/). The film is watched through the **Tramógrafo**, a made-up 1950s desk instrument for keeping time. It has a split-flap counter, a section dial and a green phosphor visor. The app itself appears in real captures, with music, sound effects and on-screen captions. There is no voice-over, so the film works muted.

## Quick path

```bash
cd video
npm ci
npx tsc --noEmit
npx remotion studio                                        # live preview
node scripts/stills.mjs out/review "Promo:S1@0.5,S7@0.8" --props='{"lang":"es","silent":true}'
SCALE=0.5 SILENT=1 bash scripts/render.sh es               # half-size draft
NAME=Tramo SILENT=1 bash scripts/render.sh es              # final: out/Tramo-ES-SILENT.mp4
NAME=Tramo SILENT=1 bash scripts/render.sh en              # final: out/Tramo-EN-SILENT.mp4
```

You need Node 20 or newer, ffmpeg and Chrome (Remotion uses it to render).

## What's where

| Path | What |
|---|---|
| `script/script.json` | Each scene's captions in both languages, the beat sheet that times them (`vo`, never spoken), and every figure the film shows, with how it was measured |
| `src/scenes/` | One module per scene: picture, looks, sounds. Scenes play in the order of the script's lines |
| `src/bookend/tramografo.ts`, `TramografoDecor.tsx` | The device: its drawing, and what moves on it |
| `src/studio/TramoWindow.tsx`, `TramoStage.tsx` | The app on screen: a capture in a browser window, with the camera, pointer and marks aimed at its real controls |
| `public/app/` | The captures of the app and `captures.json`, with the rectangles of the controls measured on each |
| `public/sfx`, `public/music` | Real recordings; credits in `public/sfx/CREDITS.md` |

## The captures

Every screen is a capture of Tramo's own components, rendered by the app with demo data: a made-up studio, made-up people and projects. The screens show the app's real Spanish UI in both cuts, since Tramo is in Spanish. A tag on screen says the data is made up.

## The figures

Every number on screen is in `script.json` → `claims`, with its source:

- **503 tests:** `pnpm test` on this repository, with the history and security changes merged.
- **1 query for 300 blocks marked as paid:** `features/time/paid.test.ts` counts the statements against a real Postgres (PGlite).
- **4 queries for the filtered history, whatever the filters:** `features/time/history.test.ts` counts them the same way.
- **8 palettes, light or dark:** `PALETTES` in `lib/theme.ts`.

## Credits

- Music: "Malt Shop Bop" by Kevin MacLeod (incompetech.com), licensed under [Creative Commons: By Attribution 4.0](http://creativecommons.org/licenses/by/4.0/). Credit it wherever the video is published.
- Sound effects: real recordings under CC0, CC-BY or the Pixabay licence, listed in `public/sfx/CREDITS.md`.
- Built from the retro CRT promo template; the Tramógrafo, the captures and the scenes are Tramo's own.

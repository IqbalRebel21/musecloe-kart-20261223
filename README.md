# Turbo Tropika Kart

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/IqbalRebel21/musecloe-kart-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/IqbalRebel21/musecloe-kart-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original pseudo-3D kart racer that runs offline in a desktop browser from
static files — no network, no build step, no libraries.

## What's inside

- **4 tracks** — Tropika Bay (beach), Sunset Mesa (sunset canyon), Neon Harbor
  (night docks), Frostpine Peak (snow), each with its own palette, scenery,
  curves, hills and minimap.
- **8 racers** on the grid, each a distinct colour with a name tag and live
  position; rubber-banding AI that brakes for corners, takes racing lines,
  dodges peels and fires items.
- **6 items** from rainbow item boxes — Pepper Boost, Triple Pepper, Bubble
  Shield, Banana Peel, Homing Rocket, Comet Star — drawn from a comeback
  table (leaders get defence, trailers get rockets and stars).
- **4 modes** — Grand Prix cup over all 4 tracks with points, Single Race,
  Time Trial, Mirror Cup (flipped tracks, faster rivals).
- **Drift boosts**: hold SHIFT through a corner, release for a mini-turbo;
  charge longer for a super boost. Off-road slows you, hits spin you once,
  shields block one hit, stars make you invincible.
- **Big readable HUD**: lap counter, position, item slot, speedometer, drift
  meter, live standings and a track minimap with every kart plotted.
- Synthesised WebAudio engine hum, countdown beeps, item jingles and fanfare.

## Controls

- Arrows / WASD — drive (gentle auto-accelerate if you just steer)
- SHIFT + steer — drift, release for boost
- SPACE / E / mouse click — use item
- Mouse — pick mode and track, start the race
- P pause · R restart · M mute · Esc menu

## Run it

Serve `game/` with any static server and open `index.html`, e.g.
`npx serve game` or `python3 -m http.server -d game`.

Curated screenshot states: `index.html?scene=grid`, `?scene=boost`,
`?scene=finish`, `?scene=menu` — real game states frozen at readable moments.

## Layout

- `game/src/tracks.js` — track data (palettes, curve recipes, minimaps)
- `game/src/racers-items.js` — racers, items, comeback table, modes
- `game/src/render.js` — sky, scenery, kart sprites, item boxes, effects
- `game/src/audio.js` — WebAudio synth
- `game/src/main.js` — road builder, physics, AI, items, HUD, screens
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes dossier)

MIT licensed. All names, art and sounds are original.

# Lantern Cartographer — 5 fog mazes, a filling map, oil-timed runs

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/silver-wren-74/lantern-cartographer-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/silver-wren-74/lantern-cartographer-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A desktop-browser maze game with no build step and no network requests.
You are a cartographer with a dying lantern: every corridor you enter is
inked onto a permanent chart (the minimap fills as you walk), the golden
exit gate throws a light pillar through the fog, and a compass needle
points the way — but dead ends burn 4 seconds of oil, so wrong turns cost.

## Play

- `node serve.ts`, then open http://localhost:8080
- **WASD / arrow keys** walk (hold to keep moving), **F** torch flare
  reveals a wide circle, **R** restart the chart, **Enter** next chart
- **Mouse click** a charted cell to chalk-mark it (click again to erase)
- 5 charts grow from 15×11 to 31×19 with more braided loops, violet locked
  gates and keys hidden in dead ends; every run is timed, step-counted and
  scored on gate + oil left + efficiency vs the shortest route

## Layout

- `game/index.html` + `game/style.css` — page, HUD, chart panel
- `game/src/maze-generator.js` — seeded carving, braiding, keys/gates, BFS
- `game/src/renderer.js` — lantern fog, exit pillar, filling minimap, compass
- `game/src/game.js` — state, input, oil timer, scoring, level flow
- `game/src/audio.js` — synthesized footsteps, thuds, chimes, fanfare
- `main.ts` — hands `game/` + `screenshots/` in and writes `dossier.json`
- `screenshots/` — 4 real browser renders (`?shot=` states in `shots.json`)

MIT licensed; see `LICENSE`.

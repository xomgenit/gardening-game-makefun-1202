[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/xomgenit/gardening-game-makefun-1202/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/xomgenit/gardening-game-makefun-1202/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

# Sunpatch Hollow

A small, complete gardening game that runs offline in a desktop browser from its own files — hoe, sow, water and harvest through four seasons in three raised beds.

Built for make.fun's "Make the best gardening game" bounty by **xomgenit** (referral: **x90fkarn**).

## Play

Serve the game folder with any static server, or use the bundled one:

```sh
node serve.ts
```

Then open <http://localhost:8080> in desktop Chrome. No network is needed: every script is a file under `game/`, and all art is drawn with canvas shapes at runtime.

## How to play

- **Walk** with WASD or the arrow keys. **Use the tool in hand** with E, or click a plot with the mouse.
- **Tools (keys 1–7 or click):** hoe, watering can, harvest basket, then four seed packets — Ember Radish (2 days), Honey Carrot (4 days), Sun Tomato (5 days, then regrows every 2), Moon Pumpkin (8 days, autumn pays half as much again).
- **Soil moisture carries between days.** Watered soil is dark; a crop only grows while its soil is moist. Sunny days dry the beds, rain waters everything.
- **Seasons:** 28 days each. Each season favours different crops, and winter grows everything at half pace. The calendar on screen shows today, the season's favoured crops, and the weather forecast.
- **Sleep (N or the Sleep button)** ends the day: crops grow, moisture drains, the calendar turns.
- **Harvest** ripe crops into the crates, click a crate to sell, and spend coins on more seed packets. The gentle year goal is 300 coins earned.

## Layout

- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (`config.js` tuning and palette, `garden.js` rules and state, `input.js` keyboard and mouse, `render.js` canvas drawing, `shots.js` screenshot scenes, `main.js` the loop).
- `screenshots/` — four real screenshots of the game (the first by name is the cover), staged with `?shot=cover|plant|harvest|rain&seed=7` — see `shots.json`.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — make.fun's dossier library, copied from the competition kit unchanged.

## Hand in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

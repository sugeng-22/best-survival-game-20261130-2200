[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/sugeng-22/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/sugeng-22/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Stranded — Isle of Embers

A top-down survival game. You wake up shipwrecked on a procedurally generated
island with nothing but the clothes on your back. Gather wood, stone and berries,
craft a campfire, an axe and a shelter — and survive the wolves that hunt when
night falls. Every dawn you live through is a point. How many days can you last?

## How to play

- **Move** — WASD or arrow keys. Click anywhere to walk there.
- **Gather** — press **E** beside a tree, rock or berry bush (or click the
  resource itself when you are close). Trees give wood, rocks give stone,
  bushes give berries. Resources regrow each dawn.
- **Craft** — **1** campfire (5 wood, 3 stone), **2** axe (3 wood, 2 stone),
  **3** shelter (8 wood, 4 stone). A campfire's light keeps wolves at bay and
  lets you rest; an axe gathers faster and hits harder; a shelter helps you
  recover health and energy.
- **Eat** — press **F** to eat berries when hunger runs low.
- **Fight** — press **Space** to swing your axe at wolves. A killed wolf
  drops meat (+2 food).
- **Pause** — **P** or **Esc**. Click or press Space to start and to retry
  after a game over.

## The island

- **Meters**: health, hunger and energy. Hunger drains steadily and faster at
  night; starving drains health. Moving costs energy; standing still — or
  resting by a fire or shelter — restores it. Exhaustion slows you down.
- **Day/night cycle**: one full day lasts about two minutes. The clock in the
  top bar shows the time of day. At night the island goes dark (only you and
  your campfires are lit) and wolves spawn and hunt you.
- **Score**: days survived. Your best run is saved in the browser.

## Sound

All sound effects are synthesized with WebAudio — chopping, gathering, eating,
crafting, wolf growls and night crickets. No audio files, no network requests.

## Run locally

```sh
node serve.ts
```

Then open <http://localhost:8080>. The game is plain static files
(`game/index.html` and its ES modules) and works fully offline in a desktop
browser.

## Screenshot scenes

`?shot=start`, `?shot=play`, `?shot=night` and `?shot=end` (each with
`&seed=N`) stage a fixed scene for screenshots; see `shots.json`.

## Files

- `game/index.html` — the page
- `game/src/main.js` — boot and the fixed-step loop
- `game/src/world.js` — the island simulation (resources, meters, wolves, crafting)
- `game/src/render.js` — canvas painting, lighting and HUD
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/shots.js` — the four screenshot scenes
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded random generator
- `vendor/makefun-game.ts` — the make.fun library, vendored unmodified
- `main.ts` — builds `dossier.json` from `game/` and `screenshots/`
- `serve.ts` — tiny local static server for development

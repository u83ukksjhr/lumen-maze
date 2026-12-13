# Lumen Run

An original browser maze game. You are a spark of light in a pitch-black labyrinth: collect every
cyan prism to unlock the exit, keep your lantern fed, and get to the green door before the dark
and the patrolling motes cost you the run.

[![reward](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

[![reward](https://make.fun/badge/best-maze-game-20261212-1200/u83ukksjhr/lumen-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

[![rank](https://make.fun/badge/best-maze-game-20261212-1200/u83ukksjhr/lumen-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)


## Play

Open `game/index.html` from any static server (no build step, no network requests):

```
node serve.ts          # http://localhost:8080
```

Arrow keys or WASD to move, click a reached cell to walk there, M to mute.

## What is in it

- Six seeded, procedurally generated mazes (11x11 to 31x31) with loops, not a single forced path.
- A lantern whose radius shrinks as you move and refills on each prism; outside it the maze is dark.
- Prisms open the exit; the door is locked red until the last one, then green and pulsing.
- A memory map that fills in as you explore, with the exit always marked.
- Timed, step-counted run with a HUD and a rank at the end (Spark, Ember, Beacon, Lumen).
- From level 3, motes patrol the corridors; a touch costs light and sends you back to your last
  junction. Levels get bigger, darker and more patrolled.
- Deterministic screenshot scenes (`?shot=start|play|end|summary&seed=1`) that play the real rules
  forward, so the images in `screenshots/` are honest renders of the game.

## Layout

`main.ts` hands the entry in (copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored library). The game itself is plain ES modules under `game/src/`:
`maze.js`, `pathfind.js`, `player.js`, `motes.js`, `game.js`, `render.js`, `hud.js`, `audio.js`,
`input.js`, `random.js`, `config.js`, `shots.js`, `main.js`.

## License

MIT — see LICENSE.

# Neon Nova Drift

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/vienridehcm-art/makefun-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/vienridehcm-art/makefun-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A fast neon arena shooter, built for the [make.fun best arcade game bounty](https://make.fun/c/best-arcade-game-20261201-2000). One ship against endless geometry: drifters that home in, darters that telegraph a charge, spinners that shoot back, and splitters that break in two. Chain kills into a combo up to x8, grab spread / rapid / shield drops, and see how many waves you can survive.

## How to play

- **WASD / Arrow keys** — fly the ship
- **Mouse** — aim
- **Hold click or Space** — fire
- **P or Esc** — pause · **M** — mute

Score sits at the top centre, lives in the top-left corner, the wave number at the top right. Clearing a wave pays a bonus; dying costs a life and resets your combo. Three lives to start, and a rare extra-life drop can take you to five.

## Features

- 4 enemy kinds with distinct behaviour (homing, telegraphed charge, ranged standoff, splitting)
- Combo multiplier (x2–x8) with a visible timer bar
- Power-ups: Spread shot, Rapid fire, Shield, Extra life
- Escalating waves with a clear bonus and a breather between them
- Synthesised WebAudio sound effects and a quiet bass pulse — no audio files
- Title, pause and game-over screens; instant restart; best score kept in the browser
- Seeded runs (`?seed=N`) and staged screenshot scenes (`?shot=title|cover|action|end`)

## Run it

Static files only — no build step, no network requests:

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static file server and open `index.html`.

## Layout

- `game/index.html` — the page, canvas and styles
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded random generator
- `game/src/audio.js` — synthesised WebAudio effects and the bass pulse
- `game/src/input.js` — keyboard and mouse
- `game/src/entities.js` — enemies, bullets, particles and power-ups
- `game/src/world.js` — state, waves, collisions, scoring and combos
- `game/src/render.js` — canvas drawing, HUD and screens
- `game/src/shots.js` — deterministic staged scenes for screenshots
- `game/src/main.js` — boot and the fixed-step game loop
- `shots.json` — the screenshot scenes and seeds

MIT licensed. Original game: no copied names, characters, art, music or levels.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vckb6aay&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>

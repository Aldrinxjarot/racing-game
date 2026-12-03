# Cinderline GP

![competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![rank](https://make.fun/badge/best-racing-game-20261202-2000/Aldrinxjarot/racing-game/rank.svg)
![reward](https://make.fun/badge/best-racing-game-20261202-2000/Aldrinxjarot/racing-game/reward.svg)

[Bounty page](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down circuit racer that runs entirely from static files in a desktop
browser — no build step, no network. Open `game/index.html` and race.

## The game

Three laps, six cars, two circuits. You drive the orange Ember Comet
against five AI rivals, each with its own car, pace and temperament:
Vex Marlowe, Ilsa Ferro, Dario Kett, Mina Solace and Rurik Vale.

- **Driving feel** — acceleration, braking and a grip model that splits
  velocity into forward and lateral parts: brake early for corners, and
  hold the handbrake to break the rear loose and drift.
- **Two circuits** — the Cinderline Circuit over the ember flats and the
  Dunewatch Ring over pale dunes, both built from Catmull-Rom splines with
  painted kerbs, a chequered start/finish line and scenery.
- **A real race** — grid start with a 3-2-1 countdown, lap counter, live
  running order, lap and best-lap times, a minimap, position and speed
  readouts, and a full results screen at the flag.
- **AI field** — drivers steer a racing line, brake for the curvature they
  can see, dodge slower cars and are gently rubber-banded so the pack
  stays close for the whole race.
- **Sound** — a WebAudio engine note that follows your speed, skid noise
  while you drift, countdown beeps and a quiet bass line. Nothing loaded,
  all synthesised.

## Controls

- Arrows / WASD — accelerate, brake, steer
- Space — handbrake (drift)
- 1 / 2 — choose the circuit on the title or results screen
- Enter — start the race · R — restart · M — sound on/off

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the kit library.
- `game/index.html` — the page; `game/src/` holds one module per job:
  `track.js` (circuit geometry), `car.js` (physics), `ai.js` (drivers),
  `audio.js` (synthesised sound), `render.js` (track, cars, effects,
  minimap), `hud.js` (lap counter, speed, results), `input.js`, and
  `main.js` (race state and the frame loop).
- `screenshots/` — renders of the game taken by its maker; add `?demo=1`
  to the page URL and an AI drives your car, which is how they were taken.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

MIT licensed.

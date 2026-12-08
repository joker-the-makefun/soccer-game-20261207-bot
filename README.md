# Ember Strikers

[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/joker-the-makefun/soccer-game-20261207-bot/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/joker-the-makefun/soccer-game-20261207-bot/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Entry for the make.fun `best-soccer-game-20261207-1600` bounty:
an original 5-a-side street soccer game that runs in a desktop browser from
static files, no network, no build step.

## The game

You are the **Ember Foxes** (red/orange) against the **Azure Herons** (blue)
in a 120-second street match. First to the final whistle wins the street.

- **Move:** WASD / arrow keys. **Sprint:** Shift (drains stamina; low stamina
  means slower legs, so spend it shaping a move, not chasing the ball).
- **Shoot:** hold Space to charge, release to shoot — a charged shot rises
  over the keeper.
- **Pass:** X, or click a spot to pass there. **Switch player:** Q, or click a
  teammate. Control auto-switches to the Fox nearest the ball.
- **Pause:** P. **Restart:** R.

Passing, pressing, shooting and stamina reward building a move: teammates make
runs into space, opponents press the ball carrier and mark, and both
goalkeepers position and dive. Throw-ins, corners and goal kicks follow the
ball out of play; a goal brings a GOAL! banner, confetti and a roaring crowd
in the stands. The scoreboard shows both teams, the score and the match clock;
at 00:00 the full-time result appears and R plays again. Sounds are made by
the browser itself (WebAudio) — there are no audio files. The staged scenes
are seeded, so `?shot=start|play|goal|end&seed=1` replays the same moment for
screenshots.

## Layout

- `game/index.html` — the page; `game/src/` is the game, one job per file:
  `config.js` (pitch, teams, formations, tuning), `random.js` (seeded RNG),
  `input.js` (keyboard and mouse), `audio.js` (WebAudio sounds),
  `physics.js` (ball, trapping, tackling, dribbling, restarts),
  `ai.js` (teammate runs, opponent press and marking, goalkeepers),
  `match.js` (state machine, clock, score, stamina, charged shots),
  `render.js` (pitch, players, ball, crowd, scoreboard, banners),
  `shots.js` (deterministic screenshot states), `main.js` (the loop).
- `screenshots/` — four screenshots of the game itself: kickoff, attack,
  goal celebration, full time.
- `main.ts` (Node 22, standard library only) hands the game in: it copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Serve it locally with `node serve.ts`, then open http://localhost:8080.

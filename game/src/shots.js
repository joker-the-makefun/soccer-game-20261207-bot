// shots.js — deterministic staged scenes for screenshots, driven by the
// URL: ?shot=start|play|goal|end (&seed=1). Every placement comes from the
// seeded RNG, and the frozen state is drawn without advancing the clock,
// so the same seed paints the same frame on every load.

import { PITCH, TUNING } from './config.js';
import { createMatch, resetKickoff } from './match.js';
import { range } from './random.js';

function scatterNear(state, cx, cy, spread, players) {
  const rng = state.rng;
  for (const player of players) {
    player.x = cx + range(rng, -spread, spread);
    player.y = cy + range(rng, -spread, spread);
  }
}

// Mid-attack: the Ember Foxes forward carries the ball toward the Azure
// box, a defender closing in, the keeper set. 1–0, 01:05 left.
function stagePlay(state) {
  state.phase = 'play';
  state.clock = 65;
  state.score = { home: 1, away: 0 };
  const rng = state.rng;
  const home = state.players.slice(0, 5);
  const away = state.players.slice(5, 10);
  const boxX = PITCH.x + PITCH.w - 200;
  const boxY = PITCH.y + PITCH.h / 2 - 20;
  const forward = home[4];
  forward.x = boxX;
  forward.y = boxY;
  forward.fx = 1;
  forward.fy = 0.1;
  state.ball.owner = forward;
  state.ball.x = forward.x + forward.fx * (TUNING.playerRadius + 6);
  state.ball.y = forward.y + forward.fy * (TUNING.playerRadius + 6);
  state.ball.lastTouch = 'home';
  state.controlled = 4;
  home[3].x = boxX - 170;
  home[3].y = boxY + 120;
  home[2].x = boxX - 260;
  home[2].y = boxY - 150;
  home[1].x = boxX - 380;
  home[1].y = boxY + 160;
  home[0].x = PITCH.x + 30;
  home[0].y = PITCH.y + PITCH.h / 2;
  away[4].x = boxX - 260;
  away[4].y = boxY - 60;
  away[3].x = boxX - 120;
  away[3].y = boxY + 70;
  away[2].x = boxX + 60;
  away[2].y = boxY - 40;
  away[1].x = boxX + 40;
  away[1].y = boxY + 90;
  away[0].x = PITCH.x + PITCH.w - 26;
  away[0].y = PITCH.y + PITCH.h / 2 + range(rng, -30, 30);
  for (const player of state.players) {
    player.vx = range(rng, -40, 40);
    player.vy = range(rng, -40, 40);
  }
  state.ball.vx = 260;
  state.ball.vy = 40;
}

// Just scored: the ball is in the net, the GOAL banner is up, confetti
// falls and the crowd is on its feet. 2–1, 00:31 left.
function stageGoal(state) {
  state.phase = 'goal';
  state.phaseTime = 0.6;
  state.clock = 31;
  state.score = { home: 2, away: 1 };
  state.cheer = 1;
  state.banner = { text: 'GOAL!', team: 'home', t: 0.6 };
  state.ball.owner = null;
  state.ball.x = PITCH.x + PITCH.w + 16;
  state.ball.y = PITCH.y + PITCH.h / 2 - 24;
  state.ball.vx = 0;
  state.ball.vy = 0;
  const home = state.players.slice(0, 5);
  const away = state.players.slice(5, 10);
  scatterNear(state, PITCH.x + PITCH.w - 260, PITCH.y + PITCH.h / 2, 90, home.slice(1));
  home[0].x = PITCH.x + 30;
  home[0].y = PITCH.y + PITCH.h / 2;
  away[0].x = PITCH.x + PITCH.w - 26;
  away[0].y = PITCH.y + PITCH.h / 2 + 40;
  scatterNear(state, PITCH.x + PITCH.w - 420, PITCH.y + PITCH.h / 2, 130, away.slice(1));
  // Confetti, placed by the seeded RNG.
  const rng = state.rng;
  const colors = ['#e8492f', '#ffb347', '#2f7de8', '#8fd4ff', '#ffd166', '#ffffff'];
  for (let i = 0; i < 160; i++) {
    state.confetti.push({
      x: range(rng, 180, 1100),
      y: range(rng, -40, 240),
      vx: range(rng, -30, 30),
      vy: range(rng, 60, 190),
      color: colors[Math.floor(rng() * colors.length)],
      size: range(rng, 4, 9),
      spin: range(rng, -4, 4),
      angle: range(rng, 0, Math.PI * 2),
    });
  }
}

// Full time: the result panel over the finished match. 2–1 to the Foxes.
function stageEnd(state) {
  state.phase = 'fulltime';
  state.clock = 0;
  state.score = { home: 2, away: 1 };
  state.result = 'Ember Foxes take the street crown!';
  resetKickoff(state, 'home');
  state.phase = 'fulltime';
  state.clock = 0;
}

export function buildShotScene(shot, seed) {
  const state = createMatch(seed);
  state.shotMode = shot;
  state.time = 1.234; // frozen so the crowd paints identically every load
  if (shot === 'start') {
    state.phase = 'title';
    resetKickoff(state, 'home');
    state.phase = 'title';
  } else if (shot === 'play') {
    stagePlay(state);
  } else if (shot === 'goal') {
    stageGoal(state);
  } else if (shot === 'end') {
    stageEnd(state);
  } else {
    state.phase = 'title';
  }
  return state;
}

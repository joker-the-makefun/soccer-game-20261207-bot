// match.js — the match itself: its state machine (title, kickoff, play,
// goal, dead ball, full time), the clock, the score, stamina, and every
// restart. The player drives the highlighted Ember Fox; the rest is AI.

import { PITCH, GOAL, MATCH_LENGTH, TEAMS, FORMATION, TUNING } from './config.js';
import { createRng, range, pick } from './random.js';
import {
  distance,
  clamp,
  createBall,
  stepBall,
  passBall,
  shootBall,
  resolveBallControl,
  checkOutOfBounds,
  clampPlayerToPitch,
} from './physics.js';
import { updateAI } from './ai.js';
import {
  moveVector,
  isDown,
  consumePress,
  consumeRelease,
  consumeClick,
} from './input.js';

const CROWD_COLORS = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#ffffff', '#e8c468'];

export function createMatch(seed) {
  const rng = createRng(seed === undefined ? 7 : seed);
  const state = {
    seed: seed === undefined ? 7 : seed,
    rng,
    phase: 'title', // title | kickoff | play | goal | deadball | fulltime
    phaseTime: 0,
    paused: false,
    clock: MATCH_LENGTH,
    score: { home: 0, away: 0 },
    players: [],
    ball: createBall(),
    controlled: 4, // index of the home forward, who takes kick-off
    kickoffTeam: 'home',
    banner: null,
    charge: 0,
    charging: false,
    crowd: [],
    confetti: [],
    cheer: 0,
    time: 0,
    deadBallLabel: '',
    result: '',
    shotMode: null,
  };
  state.controlledPlayer = () => state.players[state.controlled];
  buildPlayers(state);
  buildCrowd(state);
  resetKickoff(state, 'home');
  return state;
}

function buildPlayers(state) {
  state.players = [];
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    for (const spot of FORMATION[teamKey]) {
      const x = PITCH.x + PITCH.w * spot.fx;
      const y = PITCH.y + PITCH.h * spot.fy;
      state.players.push({
        team: teamKey,
        role: spot.role,
        num: spot.num,
        x,
        y,
        vx: 0,
        vy: 0,
        fx: team.attack,
        fy: 0,
        homeX: x,
        homeY: y,
        stamina: 100,
        tackleCd: 0,
      });
    }
  }
}

// Dots in the stands around the pitch. Their colours and seats come from
// the seeded RNG, so a staged scene is identical on every load.
function buildCrowd(state) {
  const rng = state.rng;
  const crowd = [];
  const band = (x0, x1, y0, y1) => {
    for (let i = 0; i < TUNING.crowdCount / 4; i++) {
      crowd.push({
        x: range(rng, x0, x1),
        y: range(rng, y0, y1),
        color: pick(rng, CROWD_COLORS),
        phase: rng() * Math.PI * 2,
        size: range(rng, 2.2, 3.6),
      });
    }
  };
  band(16, VIEW_W() - 16, 14, PITCH.y - 18); // north stand
  band(16, VIEW_W() - 16, PITCH.y + PITCH.h + 18, 694); // south stand
  band(14, PITCH.x - 18, PITCH.y, PITCH.y + PITCH.h); // west stand
  band(PITCH.x + PITCH.w + 18, VIEW_W() - 14, PITCH.y, PITCH.y + PITCH.h); // east stand
  state.crowd = crowd;
}

function VIEW_W() {
  return 1280;
}

// Back to the kick-off shape: both teams in formation, the ball dead
// centre at the kicking team's forward's feet.
export function resetKickoff(state, team) {
  for (const player of state.players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.fx = TEAMS[player.team].attack;
    player.fy = 0;
    player.tackleCd = 0;
  }
  const forward = state.players.find((p) => p.team === team && p.role === 'FW');
  // The kicking forward stands on the centre spot for the kick-off.
  forward.x = PITCH.x + PITCH.w / 2;
  forward.y = PITCH.y + PITCH.h / 2;
  state.ball = createBall();
  state.ball.owner = forward;
  state.ball.lastTouch = team;
  state.kickoffTeam = team;
  // The user always controls an Ember Fox, even when the Herons kick off:
  // the home forward, who presses from the front.
  state.controlled = state.players.findIndex((p) => p.team === 'home' && p.role === 'FW');
  state.charging = false;
  state.charge = 0;
}

// A fresh match: score and clock cleared, Ember Foxes to kick off.
export function restartMatch(state) {
  state.score = { home: 0, away: 0 };
  state.clock = MATCH_LENGTH;
  state.result = '';
  state.banner = null;
  state.confetti = [];
  state.cheer = 0;
  state.deadBallLabel = '';
  resetKickoff(state, 'home');
  state.phase = 'kickoff';
  state.phaseTime = 0;
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return String(minutes).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
}

function spawnConfetti(state) {
  const rng = state.rng;
  const colors = ['#e8492f', '#ffb347', '#2f7de8', '#8fd4ff', '#ffd166', '#ffffff'];
  state.confetti = [];
  for (let i = 0; i < 160; i++) {
    state.confetti.push({
      x: range(rng, 180, 1100),
      y: range(rng, -40, 240),
      vx: range(rng, -30, 30),
      vy: range(rng, 60, 190),
      color: pick(rng, colors),
      size: range(rng, 4, 9),
      spin: range(rng, -4, 4),
      angle: range(rng, 0, Math.PI * 2),
    });
  }
}

function onGoal(state, scorer, audio) {
  state.score[scorer]++;
  state.banner = { text: 'GOAL!', team: scorer, t: 0 };
  state.cheer = 1;
  state.phase = 'goal';
  state.phaseTime = 0;
  state.charging = false;
  spawnConfetti(state);
  if (audio) {
    audio.playCheer();
    audio.playWhistle(1);
  }
}

function onFullTime(state, audio) {
  state.clock = 0;
  state.phase = 'fulltime';
  state.phaseTime = 0;
  state.banner = null;
  const { home, away } = state.score;
  state.result =
    home > away
      ? 'Ember Foxes take the street crown!'
      : away > home
        ? 'Azure Herons steal it at the death!'
        : 'Dead level — a street classic ends all square!';
  if (audio) audio.playWhistle(3);
}

// Put the ball back in play after it left the pitch: throw-in, corner or
// goal kick, to the team the laws give it to.
function restartDeadBall(state, out) {
  const ball = state.ball;
  const lastTouch = ball.lastTouch;
  let receiving;
  let label;
  let bx = ball.x;
  let by = ball.y;
  if (out.type === 'throw') {
    receiving = lastTouch === 'home' ? 'away' : 'home';
    label = 'Throw-in — ' + TEAMS[receiving].name;
    bx = clamp(ball.x, PITCH.x + 10, PITCH.x + PITCH.w - 10);
    by = out.side === 'top' ? PITCH.y + 8 : PITCH.y + PITCH.h - 8;
  } else if (out.type === 'corner') {
    receiving = lastTouch === 'home' ? 'away' : 'home';
    label = 'Corner — ' + TEAMS[receiving].name;
    const nearRight = ball.x > PITCH.x + PITCH.w / 2;
    bx = nearRight ? PITCH.x + PITCH.w - 14 : PITCH.x + 14;
    by = ball.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
  } else {
    // Goal kick: the defending team restarts from its own goal area.
    receiving = lastTouch === 'home' ? 'away' : 'home';
    label = 'Goal kick — ' + TEAMS[receiving].name;
    const defendingLeft = receiving === 'home';
    bx = defendingLeft ? PITCH.x + 130 : PITCH.x + PITCH.w - 130;
    by = PITCH.y + PITCH.h / 2;
  }
  // The nearest player of the receiving team takes it.
  let taker = null;
  let best = Infinity;
  for (const player of state.players) {
    if (player.team !== receiving) continue;
    const d = distance(player.x, player.y, bx, by);
    if (d < best) {
      best = d;
      taker = player;
    }
  }
  if (taker && best > 130) {
    taker.x = bx;
    taker.y = by;
  }
  ball.owner = null;
  ball.x = bx;
  ball.y = by;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = receiving;
  state.deadBallLabel = label;
  state.phase = 'deadball';
  state.phaseTime = 0;
}

// The nearest teammate in the direction the player is moving (or toward
// the mouse when clicked) is the pass target.
function pickPassTarget(state, player, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const other of state.players) {
    if (other.team !== player.team || other === player) continue;
    const dx = other.x - player.x;
    const dy = other.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 20) continue;
    const alignment = (dx * dirX + dy * dirY) / d;
    const score = alignment * 2 - d / 400;
    if (score > bestScore) {
      bestScore = score;
      best = other;
    }
  }
  return best;
}

function switchToNearestTeammate(state) {
  const ball = state.ball;
  let best = null;
  let bestDist = Infinity;
  for (let i = 0; i < 5; i++) {
    const player = state.players[i]; // home team only
    if (i === state.controlled) continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  if (best !== null) state.controlled = best;
}

// One frame of the controlled player: run, sprint and stamina, charge a
// shot, pass, or switch players.
function updateControlledPlayer(state, dt, input, audio) {
  const player = state.controlledPlayer();
  if (player.tackleCd > 0) player.tackleCd -= dt;
  const dir = moveVector(input);
  const sprinting = isDown(input, 'ShiftLeft') || isDown(input, 'ShiftRight');
  const moving = dir.x !== 0 || dir.y !== 0;

  if (sprinting && moving && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrain * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + TUNING.staminaRegen * dt);
  }
  let speed = sprinting && player.stamina > 0 ? TUNING.sprintSpeed : TUNING.walkSpeed;
  if (player.stamina < 25) speed *= TUNING.tiredSpeed;
  if (state.charging) speed *= 0.55;

  if (moving) {
    player.x += dir.x * speed * dt;
    player.y += dir.y * speed * dt;
    player.vx = dir.x * speed;
    player.vy = dir.y * speed;
    player.fx = dir.x;
    player.fy = dir.y;
  } else {
    player.vx = 0;
    player.vy = 0;
  }
  clampPlayerToPitch(player, 0);

  const hasBall = state.ball.owner === player;

  if (consumePress(input, 'Space') && hasBall && !state.charging) {
    state.charging = true;
    state.charge = 0;
  }
  if (state.charging) {
    state.charge = Math.min(1, state.charge + dt / TUNING.chargeTime);
    if (consumeRelease(input, 'Space') || !hasBall) {
      const aim = dir.y * 55;
      shootBall(state.ball, player, state.charge, aim);
      if (audio) audio.playKick(0.4 + state.charge * 0.6);
      state.charging = false;
      state.charge = 0;
    }
  }

  if (consumePress(input, 'KeyX') && hasBall) {
    const target = pickPassTarget(state, player, dir.x || player.fx, dir.y || player.fy);
    if (target) {
      passBall(state.ball, player, target);
      if (audio) audio.playKick(0.3);
    }
  }

  if (consumePress(input, 'KeyQ')) switchToNearestTeammate(state);

  if (consumeClick(input)) {
    const mx = input.mouse.clickX;
    const my = input.mouse.clickY;
    // Clicking a teammate switches control to them.
    let clickedMate = null;
    let best = 34;
    for (let i = 0; i < 5; i++) {
      const mate = state.players[i];
      const d = distance(mate.x, mate.y, mx, my);
      if (d < best) {
        best = d;
        clickedMate = i;
      }
    }
    if (clickedMate !== null) {
      state.controlled = clickedMate;
    } else if (hasBall) {
      // Otherwise a click passes toward that spot.
      const dx = mx - player.x;
      const dy = my - player.y;
      const len = Math.hypot(dx, dy) || 1;
      const target = pickPassTarget(state, player, dx / len, dy / len);
      if (target) {
        passBall(state.ball, player, target);
        if (audio) audio.playKick(0.3);
      }
    }
  }
}

// One frame of the whole match.
export function updateMatch(state, dt, input, audio) {
  state.time += dt;
  state.cheer = Math.max(0, state.cheer - dt * 0.25);

  if (consumePress(input, 'KeyP') && (state.phase === 'play' || state.paused)) {
    state.paused = !state.paused;
  }
  if (state.paused) {
    if (consumePress(input, 'KeyR')) {
      state.paused = false;
      restartMatch(state);
    }
    return;
  }

  if (state.phase === 'title') {
    if (consumePress(input, 'Enter') || consumePress(input, 'Space') || consumeClick(input)) {
      restartMatch(state);
      if (audio) audio.playWhistle(1);
    }
    return;
  }

  if (state.phase === 'fulltime') {
    if (consumePress(input, 'KeyR') || consumePress(input, 'Enter')) {
      restartMatch(state);
      if (audio) audio.playWhistle(1);
    }
    return;
  }

  if (state.phase === 'kickoff') {
    state.phaseTime += dt;
    if (state.phaseTime >= TUNING.kickoffPause) {
      state.phase = 'play';
      state.phaseTime = 0;
    }
    return;
  }

  if (state.phase === 'goal') {
    state.phaseTime += dt;
    stepBall(state.ball, dt);
    // The ball stays in the net.
    const right = PITCH.x + PITCH.w + GOAL.depth - 6;
    const left = PITCH.x - GOAL.depth + 6;
    if (state.ball.x > right) {
      state.ball.x = right;
      state.ball.vx = 0;
    }
    if (state.ball.x < left) {
      state.ball.x = left;
      state.ball.vx = 0;
    }
    for (const piece of state.confetti) {
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.angle += piece.spin * dt;
    }
    if (state.phaseTime >= TUNING.goalPause) {
      const conceded = state.banner && state.banner.team === 'home' ? 'away' : 'home';
      state.banner = null;
      state.confetti = [];
      resetKickoff(state, conceded);
      state.phase = 'kickoff';
      state.phaseTime = 0;
    }
    return;
  }

  if (state.phase === 'deadball') {
    state.phaseTime += dt;
    if (state.phaseTime >= TUNING.deadBallPause) {
      state.phase = 'play';
      state.phaseTime = 0;
      state.deadBallLabel = '';
    }
    return;
  }

  // Phase: play.
  state.clock -= dt;
  if (state.clock <= 0) {
    onFullTime(state, audio);
    return;
  }

  updateControlledPlayer(state, dt, input, audio);
  updateAI(state, dt);
  const winner = resolveBallControl(state, dt);
  if (winner && winner.team === 'home' && state.controlled !== state.players.indexOf(winner)) {
    // Possession changed to the user's team: hand them the carrier.
    state.controlled = state.players.indexOf(winner);
  }
  stepBall(state.ball, dt);

  const out = checkOutOfBounds(state.ball);
  if (out) {
    if (out.type === 'goal') {
      onGoal(state, out.scorer, audio);
    } else {
      restartDeadBall(state, out);
    }
  }
}

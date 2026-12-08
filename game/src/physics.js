// physics.js — the ball: movement, friction, height on shots, trapping,
// tackling, dribbling, and what happens when it leaves the pitch.
// It knows nothing about the clock or the score; match.js decides those.

import { PITCH, GOAL, TUNING } from './config.js';

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the ground; a charged shot rises
    vz: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: 'home',
    spin: 0,
  };
}

// Launch the ball along an angle. Height gives it an upward arc.
export function kickBall(ball, angle, speed, height) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = height;
  if (ball.z === 0 && height > 0) ball.z = 1;
}

// A ground pass from one player to a teammate, led by the target's run.
export function passBall(ball, from, target) {
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const angle = Math.atan2(ty - from.y, tx - from.x);
  const dist = distance(from.x, from.y, tx, ty);
  const speed = Math.min(TUNING.passSpeed + dist * 0.35, 620);
  kickBall(ball, angle, speed, 0);
  ball.lastTouch = from.team;
}

// A shot at the opponent's goal. aimDy shifts the target up or down the
// mouth; charge 0..1 sets power and how high the ball rises.
export function shootBall(ball, shooter, charge, aimDy) {
  const team = shooter.team;
  const goalX = team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2 + aimDy;
  const angle = Math.atan2(goalY - shooter.y, goalX - shooter.x);
  const speed = TUNING.shotBaseSpeed + TUNING.shotChargeSpeed * charge;
  kickBall(ball, angle, speed, TUNING.shotRise * charge);
  ball.lastTouch = team;
}

// One step of ball motion: friction on the ground, gravity in the air.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const keep = Math.pow(TUNING.ballFriction, dt * 60);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= TUNING.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      ball.vx *= 0.82; // a landing ball loses pace
      ball.vy *= 0.82;
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
}

// Walk a player toward a point at a capped speed. Sets facing and velocity.
export function movePlayerToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx = 0;
    player.vy = 0;
    return true;
  }
  const step = Math.min(dist, speed * dt);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.fx = dx / dist;
  player.fy = dy / dist;
  return dist <= speed * dt;
}

// Keep a player inside the pitch (goalkeepers may step a little behind
// their line to collect a loose ball).
export function clampPlayerToPitch(player, margin) {
  player.x = clamp(player.x, PITCH.x - margin, PITCH.x + PITCH.w + margin);
  player.y = clamp(player.y, PITCH.y + 4, PITCH.y + PITCH.h - 4);
}

// The ball sticks to its owner's feet; free balls are trapped, deflected
// or stolen on contact. Returns the player who just won the ball, if any.
export function resolveBallControl(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + owner.fx * (TUNING.playerRadius + 6);
    ball.y = owner.y + owner.fy * (TUNING.playerRadius + 6);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.z = 0;
    ball.vz = 0;
    // An opponent close to the carrier can win it with a tackle.
    for (const other of state.players) {
      if (other.team === owner.team || other.tackleCd > 0) continue;
      if (distance(other.x, other.y, ball.x, ball.y) < TUNING.playerRadius + 8) {
        other.tackleCd = TUNING.tackleCooldown;
        if (Math.random() < 0.6) {
          ball.owner = other;
          ball.lastTouch = other.team;
          return other;
        }
        // Failed tackle knocks the ball loose.
        ball.owner = null;
        const angle = Math.atan2(ball.y - other.y, ball.x - other.x);
        ball.vx = Math.cos(angle) * 160;
        ball.vy = Math.sin(angle) * 160;
        ball.lastTouch = other.team;
        return null;
      }
    }
    return null;
  }

  // Loose ball: a player who reaches it traps it if it is slow enough.
  for (const player of state.players) {
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < TUNING.playerRadius + TUNING.ballRadius + 2) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < TUNING.trapSpeed && ball.z < 40) {
        ball.owner = player;
        ball.vx = 0;
        ball.vy = 0;
        ball.lastTouch = player.team;
        return player;
      }
      // A fast ball deflects off the player instead of being trapped.
      const nx = (ball.x - player.x) / (d || 1);
      const ny = (ball.y - player.y) / (d || 1);
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 1.6 * dot * nx;
        ball.vy -= 1.6 * dot * ny;
        ball.vx *= 0.55;
        ball.vy *= 0.55;
      }
    }
  }
  return null;
}

// Where the ball left the pitch, and what restart that means. A ball that
// crosses a goal line inside the mouth, low enough, is a goal.
export function checkOutOfBounds(ball) {
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const mouthTop = PITCH.y + PITCH.h / 2 - GOAL.mouth / 2;
  const mouthBottom = PITCH.y + PITCH.h / 2 + GOAL.mouth / 2;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;

  if (ball.x < left) {
    if (inMouth && ball.z < 70) return { type: 'goal', scorer: 'away' };
    return { type: ball.lastTouch === 'away' ? 'corner' : 'goalkick', side: 'left' };
  }
  if (ball.x > right) {
    if (inMouth && ball.z < 70) return { type: 'goal', scorer: 'home' };
    return { type: ball.lastTouch === 'home' ? 'corner' : 'goalkick', side: 'right' };
  }
  if (ball.y < top) return { type: 'throw', side: 'top' };
  if (ball.y > bottom) return { type: 'throw', side: 'bottom' };
  return null;
}

// Goal-line X of the goal a team defends.
export function defendedGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

// Goal-line X of the goal a team attacks.
export function attackedGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

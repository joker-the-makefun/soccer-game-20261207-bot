// ai.js — every player the user is not controlling: teammates making runs,
// opponents pressing the carrier and marking, and goalkeepers who hold
// their line and dive at shots. No AI player ever touches the input.

import { PITCH, TUNING } from './config.js';
import {
  distance,
  movePlayerToward,
  clampPlayerToPitch,
  shootBall,
  passBall,
  defendedGoalX,
  attackedGoalX,
} from './physics.js';

// The most open teammate: far from the nearest opponent, up the pitch.
function mostOpenTeammate(state, player) {
  let best = null;
  let bestScore = -Infinity;
  for (const other of state.players) {
    if (other === player || other.team !== player.team) continue;
    let nearestOpp = Infinity;
    for (const opp of state.players) {
      if (opp.team === player.team) continue;
      nearestOpp = Math.min(nearestOpp, distance(other.x, other.y, opp.x, opp.y));
    }
    const forward =
      player.team === 'home'
        ? other.x - player.x
        : player.x - other.x;
    const score = nearestOpp + forward * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = other;
    }
  }
  return best;
}

// A goalkeeper holds the line between the ball and the goal, and dives
// when a fast ball is heading for the net.
function updateGoalkeeper(state, gk, dt) {
  const ball = state.ball;
  const goalX = defendedGoalX(gk.team);
  const centerY = PITCH.y + PITCH.h / 2;
  const ballComing =
    ball.owner === null &&
    Math.hypot(ball.vx, ball.vy) > 300 &&
    ((gk.team === 'home' && ball.vx < 0) || (gk.team === 'away' && ball.vx > 0)) &&
    distance(ball.x, ball.y, goalX, ball.y) < 340;
  if (ballComing) {
    // Dive at where the ball will cross the line.
    const t = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const interceptY = ball.y + ball.vy * t;
    const lineX = gk.team === 'home' ? goalX + 14 : goalX - 14;
    movePlayerToward(gk, lineX, interceptY, TUNING.diveSpeed, dt);
    return;
  }
  // Shuffle along the goal line, tracking the ball.
  const pull = 0.42;
  const targetY = centerY + (ball.y - centerY) * pull;
  const standX = gk.team === 'home' ? goalX + 26 : goalX - 26;
  const clampedY = Math.max(centerY - 95, Math.min(centerY + 95, targetY));
  movePlayerToward(gk, standX, clampedY, TUNING.gkSpeed, dt);
  // A goalkeeper who collects the ball distributes it at once.
  if (ball.owner === gk) {
    const target = mostOpenTeammate(state, gk);
    if (target) passBall(ball, gk, target);
  }
}

// The carrier dribbles at the goal, shoots in range, passes when pressed.
function updateCarrier(state, player, dt) {
  const ball = state.ball;
  const goalX = attackedGoalX(player.team);
  const goalY = PITCH.y + PITCH.h / 2;
  const goalDist = distance(player.x, player.y, goalX, goalY);
  if (goalDist < 260) {
    const aim = (player.y - goalY) * -0.25;
    shootBall(ball, player, 0.75, aim);
    return;
  }
  let nearestOpp = Infinity;
  for (const opp of state.players) {
    if (opp.team === player.team) continue;
    nearestOpp = Math.min(nearestOpp, distance(player.x, player.y, opp.x, opp.y));
  }
  if (nearestOpp < 36) {
    const target = mostOpenTeammate(state, player);
    if (target) {
      passBall(ball, player, target);
      return;
    }
  }
  // Dribble toward goal, veering away from the nearest defender.
  let tx = goalX;
  let ty = goalY + (player.y - goalY) * 0.3;
  for (const opp of state.players) {
    if (opp.team === player.team) continue;
    const d = distance(player.x, player.y, opp.x, opp.y);
    if (d < 90) {
      ty += (player.y - opp.y) * 0.6;
    }
  }
  movePlayerToward(player, tx, ty, TUNING.aiSpeed, dt);
}

export function updateAI(state, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  for (const player of state.players) {
    if (player === state.controlledPlayer()) continue;
    if (player.tackleCd > 0) player.tackleCd -= dt;

    if (player.role === 'GK') {
      updateGoalkeeper(state, player, dt);
      clampPlayerToPitch(player, 26);
      continue;
    }

    const myTeamHasIt = carrier && carrier.team === player.team;
    const oppHasIt = carrier && carrier.team !== player.team;

    if (carrier === player) {
      updateCarrier(state, player, dt);
    } else if (myTeamHasIt) {
      // Make a run into space: push up the pitch, spread wide.
      const forward = player.team === 'home' ? 1 : -1;
      const tx = player.homeX + forward * PITCH.w * 0.16;
      const ty = player.homeY + (player.role === 'FW' ? 0 : (player.y - player.homeY) * 0.4);
      movePlayerToward(player, tx, ty, TUNING.aiSpeed * 0.85, dt);
    } else if (oppHasIt) {
      // The two closest outfielders press the carrier; the rest hold a
      // shape between the ball and their own goal.
      let pressers = 0;
      for (const mate of state.players) {
        if (mate.team !== player.team || mate.role === 'GK' || mate === player) continue;
        if (distance(mate.x, mate.y, carrier.x, carrier.y) <
            distance(player.x, player.y, carrier.x, carrier.y)) pressers++;
      }
      if (pressers < 2) {
        movePlayerToward(player, carrier.x, carrier.y, TUNING.aiSpeed * 1.05, dt);
      } else {
        const goalX = defendedGoalX(player.team);
        const tx = (player.homeX + goalX) / 2 + (carrier.x - player.homeX) * 0.25;
        const ty = player.homeY + (carrier.y - player.homeY) * 0.3;
        movePlayerToward(player, tx, ty, TUNING.aiSpeed * 0.8, dt);
      }
    } else {
      // Loose ball: the nearest player of each team chases it.
      let nearest = true;
      for (const mate of state.players) {
        if (mate.team !== player.team || mate.role === 'GK' || mate === player) continue;
        if (distance(mate.x, mate.y, ball.x, ball.y) <
            distance(player.x, player.y, ball.x, ball.y)) nearest = false;
      }
      if (nearest) {
        movePlayerToward(player, ball.x, ball.y, TUNING.aiSpeed * 1.1, dt);
      } else {
        movePlayerToward(player, player.homeX, player.homeY, TUNING.aiSpeed * 0.7, dt);
      }
    }
    clampPlayerToPitch(player, 0);
  }
}

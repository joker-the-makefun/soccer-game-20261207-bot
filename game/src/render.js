// render.js — everything the eye sees, drawn on one canvas: the stands
// and crowd, the marked pitch, the goals, the two kits, the ball with its
// shadow, the scoreboard and clock, and the title, goal and full-time
// banners. No text is drawn from any outside source.

import { VIEW, PITCH, GOAL, TEAMS, TUNING } from './config.js';
import { formatClock } from './match.js';

const PITCH_GREEN_A = '#3f9e4d';
const PITCH_GREEN_B = '#379146';
const LINE_WHITE = 'rgba(255,255,255,0.92)';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStandsAndCrowd(ctx, state) {
  ctx.fillStyle = '#0d2b18';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stand blocks around the pitch.
  ctx.fillStyle = '#123a22';
  ctx.fillRect(8, 8, VIEW.width - 16, PITCH.y - 16);
  ctx.fillRect(8, PITCH.y + PITCH.h + 8, VIEW.width - 16, VIEW.height - PITCH.y - PITCH.h - 28);
  ctx.fillRect(8, PITCH.y, PITCH.x - 16, PITCH.h);
  ctx.fillRect(PITCH.x + PITCH.w + 8, PITCH.y, VIEW.width - PITCH.x - PITCH.w - 16, PITCH.h);
  // The crowd: dots that bob when the crowd cheers.
  for (const fan of state.crowd) {
    const jump = state.cheer * Math.abs(Math.sin(state.time * 9 + fan.phase)) * 7;
    const sway = Math.sin(state.time * 1.6 + fan.phase) * 0.8;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x + sway, fan.y - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand rails.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, VIEW.width - 20, PITCH.y - 20);
  ctx.strokeRect(10, PITCH.y + PITCH.h + 10, VIEW.width - 20, VIEW.height - PITCH.y - PITCH.h - 30);
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PITCH_GREEN_A : PITCH_GREEN_B;
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = LINE_WHITE;
  ctx.fillStyle = LINE_WHITE;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.y);
  ctx.lineTo(cx, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and penalty spots, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const boxW = 150;
    const boxH = 300;
    const areaW = 68;
    const areaH = 180;
    const bx = left ? PITCH.x : PITCH.x + PITCH.w - boxW;
    const by = cy - boxH / 2;
    ctx.strokeRect(bx, by, boxW, boxH);
    const ax = left ? PITCH.x : PITCH.x + PITCH.w - areaW;
    ctx.strokeRect(ax, cy - areaH / 2, areaW, areaH);
    const spotX = left ? PITCH.x + 108 : PITCH.x + PITCH.w - 108;
    ctx.beginPath();
    ctx.arc(spotX, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cornerX = left ? PITCH.x : PITCH.x + PITCH.w;
    for (const cornerY of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(cornerX, cornerY, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  const top = cy - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const left = side === 0;
    const lineX = left ? PITCH.x : PITCH.x + PITCH.w;
    const netX = left ? lineX - GOAL.depth : lineX;
    // Net: pale mesh inside the frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(netX, top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gy = top + 12; gy < top + GOAL.mouth; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(netX, gy);
      ctx.lineTo(netX + GOAL.depth, gy);
      ctx.stroke();
    }
    for (let gx = netX + 10; gx < netX + GOAL.depth; gx += 10) {
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, top + GOAL.mouth);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = GOAL.post;
    ctx.beginPath();
    ctx.moveTo(lineX, top);
    ctx.lineTo(netX, top);
    ctx.lineTo(netX, top + GOAL.mouth);
    ctx.lineTo(lineX, top + GOAL.mouth);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lineX, top);
    ctx.lineTo(lineX, top + GOAL.mouth);
    ctx.stroke();
  }
}

function drawPlayers(ctx, state) {
  // The controlled player draws last, so the user is always fully visible
  // even when a tackler stands on the same spot.
  const controlled = state.controlledPlayer();
  const ordered = [...state.players].sort((a, b) =>
    a === controlled ? 1 : b === controlled ? -1 : 0,
  );
  for (const player of ordered) {
    const team = TEAMS[player.team];
    // Ground shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + 9, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit: coloured body, trim ring, number.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(player.x, player.y, TUNING.playerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, TUNING.playerRadius - 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.fx * (TUNING.playerRadius + 3), player.y + player.fy * (TUNING.playerRadius + 3));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.num), player.x, player.y + 0.5);
  }
  // The controlled player's highlight draws last, on top of every kit, so
  // it stays readable when a tackler stands on the same spot.
  drawControlledHighlight(ctx, state);
}

function drawControlledHighlight(ctx, state) {
  const player = state.controlledPlayer();
  // Highlight ring and arrow.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(player.x, player.y, TUNING.playerRadius + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(player.x, player.y - TUNING.playerRadius - 16);
  ctx.lineTo(player.x - 7, player.y - TUNING.playerRadius - 26);
  ctx.lineTo(player.x + 7, player.y - TUNING.playerRadius - 26);
  ctx.closePath();
  ctx.fill();
  // Stamina bar.
  const w = 40;
  const ratio = player.stamina / 100;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, player.x - w / 2, player.y - TUNING.playerRadius - 34, w, 5, 2);
  ctx.fill();
  ctx.fillStyle = ratio < 0.25 ? '#ff5a3c' : '#7ee787';
  roundRect(ctx, player.x - w / 2 + 1, player.y - TUNING.playerRadius - 33, (w - 2) * ratio, 3, 1);
  ctx.fill();
  // Shot charge ring.
  if (state.charging) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, TUNING.playerRadius + 11, -Math.PI / 2, -Math.PI / 2 + state.charge * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Motion trail so the ball reads at speed.
  if (speed > 260) {
    for (let i = 1; i <= 3; i++) {
      const t = i * 0.028;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.22 - i * 0.05) + ')';
      ctx.beginPath();
      ctx.arc(ball.x - ball.vx * t, ball.y - ball.vy * t, TUNING.ballRadius - i, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow stays on the ground; it shrinks as the ball rises.
  const shadowScale = Math.max(0.35, 1 - ball.z / 320);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, TUNING.ballRadius * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball grows slightly while airborne.
  const r = TUNING.ballRadius + ball.z * 0.02;
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Spinning patches.
  ctx.fillStyle = '#222222';
  const a = ball.spin;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(ang) * r * 0.45, by + Math.sin(ang) * r * 0.45, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, state) {
  const w = 520;
  const h = 54;
  const x = (VIEW.width - w) / 2;
  const y = 12;
  ctx.fillStyle = 'rgba(8,20,12,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.trim;
  ctx.fillText('EMBER FOXES', x + 178, y + 19);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.trim;
  ctx.fillText('AZURE HERONS', x + w - 178, y + 19);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(state.score.home + '  –  ' + state.score.away, x + w / 2, y + 19);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(formatClock(state.clock), x + w / 2, y + 43);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER STRIKERS', 18, 24);
  ctx.textAlign = 'right';
  ctx.fillText(
    state.paused ? 'PAUSED' : state.phase === 'play' ? 'LIVE' : state.phase.toUpperCase(),
    VIEW.width - 18,
    24,
  );
  ctx.textAlign = 'center';
}

function drawConfetti(ctx, state) {
  for (const piece of state.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.angle);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

function drawCenterPanel(ctx, lines, accent) {
  const w = 640;
  const h = 92 + lines.length * 30;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2 - 30;
  ctx.fillStyle = 'rgba(8,20,12,0.9)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = accent || 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  return { x, y, w, h };
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,7,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const panel = drawCenterPanel(ctx, [1, 2, 3, 4, 5, 6], '#ffb347');
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('EMBER STRIKERS', VIEW.width / 2, panel.y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('5-a-side street soccer — first to the final whistle wins the street', VIEW.width / 2, panel.y + 96);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const rows = [
    'Move — WASD or Arrow Keys        Sprint — Shift (drains stamina)',
    'Shoot — hold SPACE to charge, release to shoot (charged shots rise)',
    'Pass — X or click a spot        Switch player — Q or click a teammate',
    'Pause — P        Restart — R',
  ];
  rows.forEach((row, i) => {
    ctx.fillText(row, VIEW.width / 2, panel.y + 132 + i * 26);
  });
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press ENTER to kick off', VIEW.width / 2, panel.y + 132 + rows.length * 26 + 8);
}

function drawGoalBanner(ctx, state) {
  const pop = Math.min(1, state.phaseTime * 4);
  const scale = 0.7 + 0.3 * pop;
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, state.phaseTime * 3);
  ctx.font = 'bold 92px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOAL!', 0, 0);
  const team = TEAMS[state.banner.team];
  ctx.fillStyle = team.trim;
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  const sub = team.name + ' score — ' + state.score.home + ' : ' + state.score.away;
  ctx.font = 'bold 22px sans-serif';
  const subW = ctx.measureText(sub).width + 36;
  ctx.fillStyle = 'rgba(8,20,12,0.85)';
  roundRect(ctx, VIEW.width / 2 - subW / 2, 352, subW, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sub, VIEW.width / 2, 373);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,7,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const panel = drawCenterPanel(ctx, [1, 2, 3, 4], '#ffd166');
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, panel.y + 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(
    'Ember Foxes ' + state.score.home + '  –  ' + state.score.away + ' Azure Herons',
    VIEW.width / 2,
    panel.y + 96,
  );
  ctx.font = '18px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(state.result, VIEW.width / 2, panel.y + 130);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, panel.y + 166);
}

function drawDeadBallLabel(ctx, state) {
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(state.deadBallLabel, VIEW.width / 2, PITCH.y + PITCH.h + 52);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.deadBallLabel, VIEW.width / 2, PITCH.y + PITCH.h + 52);
}

function drawHintBar(ctx, state) {
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(
    'WASD move · Shift sprint · SPACE hold to shoot · X pass · Q switch · P pause · R restart',
    VIEW.width / 2,
    VIEW.height - 9,
  );
}

// One full frame: stands, pitch, goals, players, ball, scoreboard, banners.
export function drawGame(ctx, state) {
  drawStandsAndCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'goal' && state.banner) drawGoalBanner(ctx, state);
  if (state.phase === 'deadball' && state.deadBallLabel) drawDeadBallLabel(ctx, state);
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(4,12,7,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2);
  }
  if (state.phase === 'play' || state.phase === 'kickoff') drawHintBar(ctx, state);
}

// main.js — wiring: the canvas, the loop, the input and the sound.
// A ?shot= URL freezes a staged scene for screenshots; without one the
// match plays live.

import { createMatch, updateMatch } from './match.js';
import { createInput, endFrame } from './input.js';
import { drawGame } from './render.js';
import { buildShotScene } from './shots.js';
import { initAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);
const input = createInput(canvas);

let state = shot ? buildShotScene(shot, seed) : createMatch(seed);
let audio = null;

function ensureAudio() {
  if (!audio) audio = initAudio();
}
window.addEventListener('pointerdown', ensureAudio);
window.addEventListener('keydown', ensureAudio);

// Draw once immediately so a screenshot never catches a blank canvas.
drawGame(ctx, state);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    updateMatch(state, dt, input, audio);
  }
  drawGame(ctx, state);
  endFrame(input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

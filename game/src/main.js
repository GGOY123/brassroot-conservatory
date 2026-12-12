// Boot and game loop: fixed-step updates, one canvas, no network.

import { STAGE, STEP } from './config.js';
import { createRun, updateRun } from './state.js';
import { attachInput } from './input.js';
import { drawBackdrop, drawMazeScene, mazeLayout } from './render.js';
import { drawPanel, drawToast, drawOverlays } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = STAGE.width;
canvas.height = STAGE.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const run = createRun(seed);
const shot = params.get('shot');
if (shot) stageShot(run, shot);

const held = attachInput(canvas, run, () => mazeLayout(run));

let lastTimestamp = performance.now();
let accumulator = 0;
let framesRendered = 0;

function frame(timestamp) {
  const elapsed = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    updateRun(run, STEP, held);
    accumulator -= STEP;
  }
  const time = timestamp / 1000;
  drawBackdrop(ctx, time);
  drawMazeScene(ctx, run, time);
  drawPanel(ctx, run, time);
  drawToast(ctx, run);
  drawOverlays(ctx, run, time);
  framesRendered += 1;
  if (shot && framesRendered >= 12) document.documentElement.dataset.shotReady = 'true';
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

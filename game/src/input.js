// Keyboard and mouse. Keys give an instant held direction; the mouse shows
// a dotted A* route on hover and walks it on click. Either input interrupts
// the other, so control always answers at once.

import { ensureAudio, setMuted } from './audio.js';
import { pathTo, walkPathTo, restartRun, nextWing } from './state.js';

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function attachInput(canvas, run, layout) {
  const held = { dx: 0, dy: 0, dash: false };
  const pressed = [];

  function refreshHeld() {
    const last = pressed[pressed.length - 1];
    held.dx = last ? last[0] : 0;
    held.dy = last ? last[1] : 0;
  }

  function startIfTitle() {
    if (run.phase === 'title') { run.phase = 'playing'; return true; }
    return false;
  }

  window.addEventListener('keydown', (event) => {
    ensureAudio();
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      startIfTitle();
      const dir = KEY_DIRS[event.code];
      if (!pressed.includes(dir)) pressed.push(dir);
      refreshHeld();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.dash = true;
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      if (run.phase === 'title') run.phase = 'playing';
      else if (run.phase === 'win') restartRun(run);
      else if (run.phase === 'wing-clear') nextWing(run);
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (run.phase === 'playing') run.phase = 'paused';
      else if (run.phase === 'paused' || run.phase === 'help') run.phase = 'playing';
    }
    if (event.code === 'KeyH') {
      if (run.phase === 'playing' || run.phase === 'paused') run.phase = 'help';
      else if (run.phase === 'help') run.phase = 'playing';
    }
    if (event.code === 'KeyR' && run.phase !== 'title') restartRun(run);
    if (event.code === 'KeyM') {
      run.muted = !run.muted;
      setMuted(run.muted);
    }
  });

  window.addEventListener('keyup', (event) => {
    if (KEY_DIRS[event.code]) {
      const dir = KEY_DIRS[event.code];
      const index = pressed.indexOf(dir);
      if (index >= 0) pressed.splice(index, 1);
      refreshHeld();
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.dash = false;
  });

  function eventCell(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    const { originX, originY, cell } = layout();
    const cx = Math.floor((px - originX) / cell);
    const cy = Math.floor((py - originY) / cell);
    if (cx < 0 || cy < 0 || cx >= run.maze.cols || cy >= run.maze.rows) return null;
    return { x: cx, y: cy };
  }

  canvas.addEventListener('mousemove', (event) => {
    if (run.phase !== 'playing') { run.previewPath = null; run.hoverCell = null; return; }
    const cell = eventCell(event);
    run.hoverCell = cell;
    run.previewPath = cell ? pathTo(run, cell) : null;
  });

  canvas.addEventListener('mouseleave', () => {
    run.previewPath = null;
    run.hoverCell = null;
  });

  canvas.addEventListener('click', (event) => {
    ensureAudio();
    if (startIfTitle()) return;
    if (run.phase === 'win') { restartRun(run); return; }
    if (run.phase === 'wing-clear') { nextWing(run); return; }
    if (run.phase !== 'playing') return;
    const cell = eventCell(event);
    if (cell) walkPathTo(run, cell);
  });

  return held;
}

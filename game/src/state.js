// Run state and rules: wings, timer, steps, seeds, shears, thorns, gates.
// Rendering reads this state; input only asks it to move. Keeping rules here
// lets the Node sim test exercise the whole game without a browser.

import { WINGS, TIMING, MOVE } from './config.js';
import { generateWing, cellKey, edgeKey, openNeighbors } from './maze-gen.js';
import { findPath, makeEdgeRule } from './pathfind.js';
import { sounds } from './audio.js';

export function createRun(seed = 7) {
  const run = {
    seed,
    phase: 'title', // title | playing | paused | help | wing-clear | win
    wingIndex: 0,
    totalTime: 0,
    totalSteps: 0,
    thornHits: 0,
    wingTimes: [],
    muted: false,
    shotMode: false,
  };
  startWing(run, 0);
  return run;
}

export function startWing(run, wingIndex) {
  const wing = WINGS[wingIndex];
  run.wingIndex = wingIndex;
  run.wing = wing;
  run.maze = generateWing(wing, run.seed + wingIndex * 101);
  run.time = 0;
  run.steps = 0;
  run.seedsHeld = 0;
  run.shears = 0;
  run.cutVines = new Set();
  run.explored = new Set();
  run.deadEndsFound = new Set();
  run.particles = [];
  run.toast = null;
  run.penaltyFlash = 0;
  run.slowTimer = 0;
  run.stamina = 1;
  run.dashing = false;
  run.pathQueue = [];
  run.previewPath = null;
  run.hoverCell = null;
  run.gatePhase = 0;
  run.gateWasOpen = true;
  run.clearTimer = 0;
  run.lockedToastAt = -10;
  run.player = {
    cx: run.maze.start.x, cy: run.maze.start.y,
    fromX: run.maze.start.x, fromY: run.maze.start.y,
    toX: run.maze.start.x, toY: run.maze.start.y,
    moveT: 1, facing: 'east', bobPhase: 0, moving: false,
  };
  markExplored(run, run.player.cx, run.player.cy);
}

export function exitUnlocked(run) {
  return run.seedsHeld >= run.wing.seeds;
}

export function rotatingOpen(run) {
  return (run.gatePhase % TIMING.gatePeriod) < TIMING.gateOpen;
}

export function gateCountdown(run) {
  const phase = run.gatePhase % TIMING.gatePeriod;
  return phase < TIMING.gateOpen ? TIMING.gateOpen - phase : TIMING.gatePeriod - phase;
}

function markExplored(run, x, y) {
  // The map fills with where the keeper has stood and what they could see
  // through open passages from there.
  run.explored.add(cellKey(x, y));
  for (const next of openNeighbors(run.maze, x, y)) run.explored.add(cellKey(next.x, next.y));
  for (const seed of run.maze.seeds) {
    if (run.explored.has(cellKey(seed.x, seed.y))) seed.seen = true;
  }
}

export function showToast(run, text, kind = 'info') {
  run.toast = { text, kind, until: run.time + TIMING.toast };
}

function spawnParticles(run, x, y, kind, count) {
  for (let i = 0; i < count; i++) {
    run.particles.push({
      x, y, kind,
      vx: (Math.random() - 0.5) * 1.6,
      vy: -Math.random() * 1.4 - 0.2,
      life: 0.7 + Math.random() * 0.7,
      age: 0,
      size: 0.05 + Math.random() * 0.08,
      spin: Math.random() * Math.PI * 2,
    });
  }
}

// Can the keeper cross from (ax,ay) to the adjacent (bx,by) right now?
// Returns 'open', 'vine' (cuttable), 'rotating' (shut hedge) or 'wall'.
export function crossingKind(run, ax, ay, bx, by) {
  const key = edgeKey(ax, ay, bx, by);
  if (run.maze.vines.has(key)) return run.cutVines.has(key) ? 'open' : 'vine';
  const dir = bx > ax ? 2 : bx < ax ? 8 : by > ay ? 4 : 1;
  if (run.maze.walls[ay][ax] & dir) return 'wall';
  if (run.maze.rotating.has(key) && !rotatingOpen(run)) return 'rotating';
  return 'open';
}

export function tryMove(run, dx, dy) {
  const player = run.player;
  if (run.phase !== 'playing' || player.moveT < 1) return false;
  const nx = player.cx + dx, ny = player.cy + dy;
  if (nx < 0 || ny < 0 || nx >= run.maze.cols || ny >= run.maze.rows) return false;
  player.facing = dx > 0 ? 'east' : dx < 0 ? 'west' : dy > 0 ? 'south' : 'north';
  const kind = crossingKind(run, player.cx, player.cy, nx, ny);
  if (kind === 'wall') { sounds.bump(); return false; }
  if (kind === 'rotating') {
    showToast(run, `Hedge gate shut — opens in ${gateCountdown(run).toFixed(0)}s`, 'warn');
    sounds.bump();
    return false;
  }
  if (kind === 'vine') {
    if (run.shears <= 0) {
      showToast(run, 'Thick vines — find the pruning shears', 'warn');
      sounds.bump();
      return false;
    }
    run.shears -= 1;
    run.cutVines.add(edgeKey(player.cx, player.cy, nx, ny));
    spawnParticles(run, (player.cx + nx) / 2 + 0.5, (player.cy + ny) / 2 + 0.5, 'leaf', 22);
    showToast(run, 'Vines cut — shortcut open!', 'good');
    sounds.snip();
  }
  player.fromX = player.cx; player.fromY = player.cy;
  player.toX = nx; player.toY = ny;
  player.moveT = 0;
  player.moving = true;
  return true;
}

function enterCell(run, x, y) {
  run.steps += 1;
  run.totalSteps += 1;
  markExplored(run, x, y);
  sounds.step();
  spawnParticles(run, x + 0.5, y + 0.85, 'puff', 2);

  for (const seed of run.maze.seeds) {
    if (!seed.taken && seed.x === x && seed.y === y) {
      seed.taken = true;
      run.seedsHeld += 1;
      spawnParticles(run, x + 0.5, y + 0.5, 'petal', 26);
      sounds.seed();
      if (exitUnlocked(run)) {
        showToast(run, 'All sun-seeds gathered — the exit gate is open!', 'good');
        sounds.gateOpen();
      } else {
        showToast(run, `Sun-seed ${run.seedsHeld} of ${run.wing.seeds} — the gate still sleeps`, 'good');
      }
    }
  }

  const pickup = run.maze.shearsPickup;
  if (!pickup.taken && pickup.x === x && pickup.y === y) {
    pickup.taken = true;
    run.shears += run.wing.shearsUses;
    spawnParticles(run, x + 0.5, y + 0.5, 'spark', 16);
    showToast(run, `Pruning shears — cut ${run.wing.shearsUses} vine gate${run.wing.shearsUses > 1 ? 's' : ''}`, 'good');
    sounds.shears();
  }

  for (const thorn of run.maze.thorns) {
    if (thorn.active && thorn.x === x && thorn.y === y) {
      thorn.active = false;
      run.thornHits += 1;
      run.time += TIMING.thornPenalty;
      run.totalTime += TIMING.thornPenalty;
      run.penaltyFlash = TIMING.penaltyFlash;
      run.slowTimer = TIMING.thornSlow;
      spawnParticles(run, x + 0.5, y + 0.6, 'thorn', 14);
      showToast(run, `Thorns! +${TIMING.thornPenalty}s — wrong turns cost time`, 'bad');
      sounds.thorn();
    }
  }

  const isExit = x === run.maze.exit.x && y === run.maze.exit.y;
  if (isExit) {
    if (exitUnlocked(run)) { finishWing(run); return; }
    if (run.time - run.lockedToastAt > 2) {
      run.lockedToastAt = run.time;
      showToast(run, `Exit gate locked — ${run.seedsHeld}/${run.wing.seeds} sun-seeds`, 'warn');
      sounds.locked();
    }
    return;
  }

  const degree = openNeighbors(run.maze, x, y).length;
  const key = cellKey(x, y);
  const isStart = x === run.maze.start.x && y === run.maze.start.y;
  if (degree === 1 && !isStart && !run.deadEndsFound.has(key)) {
    run.deadEndsFound.add(key);
    if (!run.toast || run.toast.until < run.time) {
      showToast(run, 'Dead end — the map remembers it', 'info');
      sounds.deadEnd();
    }
  }
}

function finishWing(run) {
  run.wingTimes[run.wingIndex] = run.time;
  spawnParticles(run, run.maze.exit.x + 0.5, run.maze.exit.y + 0.5, 'petal', 60);
  if (run.wingIndex >= WINGS.length - 1) {
    run.phase = 'win';
    sounds.win();
    for (let i = 0; i < 5; i++) {
      spawnParticles(run, Math.random() * run.maze.cols, Math.random() * run.maze.rows * 0.5, 'petal', 18);
    }
  } else {
    run.phase = 'wing-clear';
    run.clearTimer = TIMING.wingClearHold;
    sounds.gateOpen();
  }
}

export function nextWing(run) {
  startWing(run, run.wingIndex + 1);
  run.phase = 'playing';
  showToast(run, `${run.wing.name} — gather ${run.wing.seeds} sun-seeds`, 'info');
}

export function restartRun(run) {
  run.totalTime = 0;
  run.totalSteps = 0;
  run.thornHits = 0;
  run.wingTimes = [];
  startWing(run, 0);
  run.phase = 'playing';
}

export function pathTo(run, target) {
  const rule = makeEdgeRule(run.maze, run.cutVines, rotatingOpen(run), run.shears > 0);
  return findPath(run.maze, { x: run.player.cx, y: run.player.cy }, target, rule);
}

export function walkPathTo(run, target) {
  const path = pathTo(run, target);
  if (!path || path.length < 2) return false;
  run.pathQueue = path.slice(1);
  return true;
}

export function updateRun(run, dt, held) {
  // Particles and toasts animate in every phase so overlays feel alive.
  for (const particle of run.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += (particle.kind === 'petal' || particle.kind === 'leaf' ? 0.55 : 1.6) * dt;
    particle.spin += dt * 4;
  }
  run.particles = run.particles.filter((p) => p.age < p.life);
  if (run.penaltyFlash > 0) run.penaltyFlash -= dt;
  if (run.shotMode) return;

  if (run.phase === 'wing-clear') {
    run.clearTimer -= dt;
    if (run.clearTimer <= 0) nextWing(run);
    return;
  }
  if (run.phase !== 'playing') return;

  run.time += dt;
  run.totalTime += dt;
  run.gatePhase += dt;
  const openNow = rotatingOpen(run);
  if (openNow !== run.gateWasOpen) {
    run.gateWasOpen = openNow;
    if (run.maze.rotating.size) sounds.gateCreak();
  }
  if (run.slowTimer > 0) run.slowTimer -= dt;

  const wantDash = held.dash && run.stamina > MOVE.dashMinimum;
  run.dashing = wantDash && run.player.moveT < 1;
  if (run.dashing) run.stamina = Math.max(0, run.stamina - MOVE.dashStaminaDrain * dt);
  else run.stamina = Math.min(1, run.stamina + MOVE.staminaRegen * dt);

  const player = run.player;
  if (player.moveT < 1) {
    let speed = 1 / MOVE.seconds;
    if (run.dashing) speed *= MOVE.dashMultiplier;
    if (run.slowTimer > 0) speed *= 0.45;
    player.moveT = Math.min(1, player.moveT + dt * speed);
    player.bobPhase += dt * speed * Math.PI;
    if (player.moveT >= 1) {
      player.cx = player.toX;
      player.cy = player.toY;
      player.moving = false;
      enterCell(run, player.cx, player.cy);
    }
  }

  if (run.phase === 'playing' && player.moveT >= 1) {
    if (held.dx || held.dy) {
      run.pathQueue = [];
      tryMove(run, held.dx, held.dy);
    } else if (run.pathQueue.length) {
      const next = run.pathQueue[0];
      const dx = next.x - player.cx, dy = next.y - player.cy;
      if (Math.abs(dx) + Math.abs(dy) !== 1) { run.pathQueue = []; }
      else if (tryMove(run, dx, dy)) { run.pathQueue.shift(); }
      else { run.pathQueue = []; }
    }
  }
}

export function playerRenderPos(run) {
  const p = run.player;
  const t = p.moveT;
  const eased = t * t * (3 - 2 * t);
  return {
    x: p.fromX + (p.toX - p.fromX) * eased + 0.5,
    y: p.fromY + (p.toY - p.fromY) * eased + 0.5,
    bob: p.moveT < 1 ? Math.abs(Math.sin(p.bobPhase)) * 0.06 : 0,
  };
}

export function starRating(run) {
  const parTime = WINGS.reduce((sum, wing) => sum + wing.parTime, 0);
  const parSteps = WINGS.reduce((sum, wing) => sum + wing.parSteps, 0);
  let stars = 1;
  if (run.totalTime <= parTime && run.totalSteps <= parSteps * 1.15) stars = 2;
  if (run.totalTime <= parTime * 0.72 && run.totalSteps <= parSteps * 0.9 && run.thornHits <= 2) stars = 3;
  return stars;
}

export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

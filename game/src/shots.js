// Deterministic staged scenes for screenshots. Each scene sets real run
// state — explored cells from an actual breadth-first walk, seeds collected,
// timer and steps counted — then freezes the clock. Nothing is composited;
// the screenshot is the game rendering its own state.

import { bfsDistances, cellKey, parseEdge } from './maze-gen.js';
import { startWing, pathTo, showToast } from './state.js';

function fillExplored(run, fraction) {
  const dist = bfsDistances(run.maze, run.maze.start);
  const ordered = [...dist.entries()].sort((a, b) => a[1] - b[1]);
  const count = Math.floor(ordered.length * fraction);
  run.explored = new Set(ordered.slice(0, count).map(([key]) => key));
  for (const seed of run.maze.seeds) {
    if (run.explored.has(cellKey(seed.x, seed.y))) seed.seen = true;
  }
}

function placePlayer(run, cell) {
  run.player.cx = cell.x;
  run.player.cy = cell.y;
  run.player.fromX = cell.x;
  run.player.fromY = cell.y;
  run.player.toX = cell.x;
  run.player.toY = cell.y;
  run.player.moveT = 1;
  run.player.facing = 'east';
  run.explored.add(cellKey(cell.x, cell.y));
}

function collectSeeds(run, count) {
  run.maze.seeds.forEach((seed, index) => {
    if (index < count) { seed.taken = true; seed.seen = true; }
  });
  run.seedsHeld = count;
}

function scatterPetals(run, count) {
  for (let i = 0; i < count; i++) {
    run.particles.push({
      x: Math.random() * run.maze.cols,
      y: Math.random() * run.maze.rows * 0.7,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 0.25 + Math.random() * 0.4,
      kind: 'petal',
      life: 3,
      age: Math.random(),
      size: 0.07 + Math.random() * 0.07,
      spin: Math.random() * Math.PI * 2,
    });
  }
}

export function stageShot(run, name) {
  run.shotMode = true;

  if (name === 'cover') {
    startWing(run, 1);
    run.phase = 'playing';
    fillExplored(run, 0.55);
    collectSeeds(run, 2);
    run.maze.shearsPickup.taken = true;
    run.shears = 1;
    run.time = 83.4;
    run.steps = 87;
    run.totalTime = 83.4;
    run.totalSteps = 87;
    run.gatePhase = 2.2;
    // Stand mid-maze on an explored cell, previewing the route to a seed.
    const dist = bfsDistances(run.maze, run.maze.start);
    let stand = run.maze.start, bestScore = -1;
    for (const [key, d] of dist) {
      if (!run.explored.has(key)) continue;
      const [x, y] = key.split(',').map(Number);
      const score = -Math.abs(d - 26) - Math.abs(x - run.maze.cols / 2) * 0.4;
      if (score > bestScore) { bestScore = score; stand = { x, y }; }
    }
    placePlayer(run, stand);
    const target = run.maze.seeds.find((seed) => !seed.taken);
    if (target) run.previewPath = pathTo(run, target);
    showToast(run, 'Sun-seed 2 of 4 — the gate still sleeps', 'good');
    scatterPetals(run, 14);
    return;
  }

  if (name === 'tool') {
    startWing(run, 1);
    run.phase = 'playing';
    fillExplored(run, 0.72);
    collectSeeds(run, 3);
    run.maze.shearsPickup.taken = true;
    run.shears = 1;
    run.time = 142.7;
    run.steps = 158;
    run.totalTime = 142.7;
    run.totalSteps = 158;
    run.gatePhase = 1.4;
    const vineKey = [...run.maze.vines][0];
    if (vineKey) {
      const edge = parseEdge(vineKey);
      run.cutVines.add(vineKey);
      placePlayer(run, { x: edge.ax, y: edge.ay });
      run.player.facing = edge.bx > edge.ax ? 'east' : 'south';
      for (let i = 0; i < 26; i++) {
        run.particles.push({
          x: (edge.ax + edge.bx) / 2 + 0.5 + (Math.random() - 0.5) * 0.7,
          y: (edge.ay + edge.by) / 2 + 0.5 + (Math.random() - 0.5) * 0.7,
          vx: (Math.random() - 0.5) * 1.4,
          vy: -Math.random() * 0.9,
          kind: 'leaf',
          life: 2.4,
          age: Math.random() * 0.5,
          size: 0.07 + Math.random() * 0.08,
          spin: Math.random() * Math.PI * 2,
        });
      }
    }
    showToast(run, 'Vines cut — shortcut open!', 'good');
    return;
  }

  if (name === 'thorn') {
    startWing(run, 2);
    run.phase = 'playing';
    fillExplored(run, 0.8);
    collectSeeds(run, 3);
    run.maze.shearsPickup.taken = true;
    run.shears = 0;
    run.time = 268.9;
    run.steps = 311;
    run.totalTime = 268.9;
    run.totalSteps = 311;
    run.thornHits = 2;
    run.penaltyFlash = 1.5;
    run.gatePhase = 5.6; // rotating hedges shut, countdown ring showing
    const thorn = run.maze.thorns[0];
    if (thorn) {
      thorn.active = false;
      placePlayer(run, { x: thorn.x, y: thorn.y });
      for (let i = 0; i < 16; i++) {
        run.particles.push({
          x: thorn.x + 0.5 + (Math.random() - 0.5) * 0.6,
          y: thorn.y + 0.6 + (Math.random() - 0.5) * 0.4,
          vx: (Math.random() - 0.5) * 1.6,
          vy: -Math.random() * 1.2,
          kind: 'thorn',
          life: 2,
          age: Math.random() * 0.4,
          size: 0.06 + Math.random() * 0.06,
          spin: Math.random() * Math.PI * 2,
        });
      }
    }
    showToast(run, 'Thorns! +5s — wrong turns cost time', 'bad');
    return;
  }

  if (name === 'win') {
    startWing(run, 2);
    fillExplored(run, 0.92);
    collectSeeds(run, run.wing.seeds);
    run.time = 391.2;
    run.steps = 462;
    run.totalTime = 812.6;
    run.totalSteps = 934;
    run.thornHits = 1;
    run.wingTimes = [168.4, 252.0, 391.2];
    placePlayer(run, run.maze.exit);
    run.phase = 'win';
    scatterPetals(run, 46);
  }
}

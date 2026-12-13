// Canvas rendering of the conservatory: glass backdrop, stone corridors,
// bold hedge walls, the exit gate with its light beam, tools, thorns,
// particles and the keeper. Presentation is tuned to read at thumbnail size.
// Everything is drawn from state each frame; there are no image assets.

import { STAGE, MAZE_AREA, PALETTE, FONT } from './config.js';
import { parseEdge, cellKey } from './maze-gen.js';
import { playerRenderPos, exitUnlocked, rotatingOpen, gateCountdown } from './state.js';

export function mazeLayout(run) {
  const cell = Math.floor(Math.min(MAZE_AREA.width / run.maze.cols, MAZE_AREA.height / run.maze.rows));
  const width = cell * run.maze.cols;
  const height = cell * run.maze.rows;
  return {
    cell,
    originX: MAZE_AREA.x + (MAZE_AREA.width - width) / 2,
    originY: MAZE_AREA.y + (MAZE_AREA.height - height) / 2,
    width, height,
  };
}

// Deterministic per-cell hash so leaf speckle never shimmers between frames.
function hash2(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  gradient.addColorStop(0, '#0d2b22');
  gradient.addColorStop(0.55, PALETTE.backdrop);
  gradient.addColorStop(1, PALETTE.backdropDeep);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);

  // Glass roof arcs and light rays: the conservatory shell behind the maze.
  ctx.save();
  ctx.strokeStyle = 'rgba(140, 210, 180, 0.13)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(STAGE.width / 2, STAGE.height + 260, 420 + i * 130, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(STAGE.width / 2 + i * 60, -40);
    ctx.lineTo(STAGE.width / 2 + i * 260, STAGE.height);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(246, 201, 90, 0.045)';
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(time * 0.12 + i * 2.1) * 26;
    ctx.beginPath();
    ctx.moveTo(180 + i * 380 + sway, 0);
    ctx.lineTo(330 + i * 380 + sway, 0);
    ctx.lineTo(180 + i * 380 + sway, STAGE.height);
    ctx.lineTo(20 + i * 380 + sway, STAGE.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFloor(ctx, run, layout) {
  const { cell, originX, originY } = layout;
  for (let y = 0; y < run.maze.rows; y++) for (let x = 0; x < run.maze.cols; x++) {
    const px = originX + x * cell, py = originY + y * cell;
    ctx.fillStyle = (x + y) % 2 ? PALETTE.stone : PALETTE.stoneAlt;
    ctx.fillRect(px, py, cell, cell);
    if (run.explored.has(cellKey(x, y))) {
      ctx.fillStyle = PALETTE.trail;
      ctx.fillRect(px, py, cell, cell);
    }
    ctx.fillStyle = PALETTE.stoneSpeck;
    for (let i = 0; i < 3; i++) {
      const sx = px + hash2(x, y, i) * cell;
      const sy = py + hash2(y, x, i + 7) * cell;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  ctx.strokeStyle = 'rgba(122, 87, 28, 0.25)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= run.maze.cols; x++) {
    ctx.beginPath();
    ctx.moveTo(originX + x * cell, originY);
    ctx.lineTo(originX + x * cell, originY + layout.height);
    ctx.stroke();
  }
  for (let y = 0; y <= run.maze.rows; y++) {
    ctx.beginPath();
    ctx.moveTo(originX, originY + y * cell);
    ctx.lineTo(originX + layout.width, originY + y * cell);
    ctx.stroke();
  }
}

function drawDeadEndPlanters(ctx, run, layout) {
  const { cell, originX, originY } = layout;
  for (const key of run.deadEndsFound) {
    const [x, y] = key.split(',').map(Number);
    const cx = originX + (x + 0.5) * cell, cy = originY + (y + 0.5) * cell;
    ctx.strokeStyle = 'rgba(120, 20, 67, 0.55)';
    ctx.lineWidth = Math.max(2, cell * 0.07);
    const r = cell * 0.16;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
}

function drawThorns(ctx, run, layout) {
  const { cell, originX, originY } = layout;
  for (const thorn of run.maze.thorns) {
    const px = originX + thorn.x * cell, py = originY + thorn.y * cell;
    ctx.save();
    ctx.globalAlpha = thorn.active ? 1 : 0.32;
    ctx.fillStyle = 'rgba(120, 20, 67, 0.20)';
    ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
    ctx.strokeStyle = PALETTE.magentaDeep;
    ctx.lineWidth = Math.max(2, cell * 0.06);
    for (let i = 0; i < 7; i++) {
      const bx = px + cell * (0.16 + hash2(thorn.x, thorn.y, i) * 0.68);
      const by = py + cell * 0.86;
      const tipX = bx + (hash2(thorn.y, thorn.x, i) - 0.5) * cell * 0.3;
      const tipY = py + cell * (0.2 + hash2(thorn.x, i, thorn.y) * 0.3);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx, (by + tipY) / 2, tipX, tipY);
      ctx.stroke();
      ctx.fillStyle = PALETTE.magenta;
      ctx.beginPath();
      ctx.arc(tipX, tipY, Math.max(2, cell * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSeedsAndShears(ctx, run, layout, time) {
  const { cell, originX, originY } = layout;
  for (const seed of run.maze.seeds) {
    if (seed.taken) continue;
    const cx = originX + (seed.x + 0.5) * cell;
    const cy = originY + (seed.y + 0.5) * cell + Math.sin(time * 2.4 + seed.x) * cell * 0.05;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.75);
    glow.addColorStop(0, 'rgba(246, 201, 90, 0.75)');
    glow.addColorStop(1, 'rgba(246, 201, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.75, 0, Math.PI * 2); ctx.fill();
    // Pedestal and orb: a sun-seed worth detouring for.
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(cx - cell * 0.07, cy + cell * 0.12, cell * 0.14, cell * 0.26);
    ctx.fillRect(cx - cell * 0.2, cy + cell * 0.36, cell * 0.4, cell * 0.08);
    const orb = ctx.createRadialGradient(cx - cell * 0.08, cy - cell * 0.1, 1, cx, cy, cell * 0.24);
    orb.addColorStop(0, '#fff3c4');
    orb.addColorStop(0.55, PALETTE.gold);
    orb.addColorStop(1, PALETTE.goldDeep);
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.23, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#5d7a2e';
    ctx.beginPath();
    ctx.ellipse(cx + cell * 0.1, cy - cell * 0.26, cell * 0.13, cell * 0.06, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const pickup = run.maze.shearsPickup;
  if (!pickup.taken) {
    const cx = originX + (pickup.x + 0.5) * cell;
    const cy = originY + (pickup.y + 0.5) * cell + Math.sin(time * 2 + 1) * cell * 0.04;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.65);
    glow.addColorStop(0, 'rgba(150, 220, 200, 0.55)');
    glow.addColorStop(1, 'rgba(150, 220, 200, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.65, 0, Math.PI * 2); ctx.fill();
    drawShearsIcon(ctx, cx, cy, cell * 0.62, -0.5);
  }
}

export function drawShearsIcon(ctx, cx, cy, size, angle = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#d9e6e2';
  ctx.lineWidth = Math.max(2.5, size * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.42, size * 0.3); ctx.lineTo(size * 0.45, -size * 0.34);
  ctx.moveTo(-size * 0.42, -size * 0.3); ctx.lineTo(size * 0.45, size * 0.34);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.coral;
  ctx.lineWidth = Math.max(2.5, size * 0.1);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(-size * 0.5, side * size * 0.36, size * 0.17, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.arc(0, 0, size * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawExitGate(ctx, run, layout, time) {
  const { cell, originX, originY } = layout;
  const ex = run.maze.exit.x, ey = run.maze.exit.y;
  const px = originX + ex * cell, py = originY + ey * cell;
  const cx = px + cell / 2;
  const unlocked = exitUnlocked(run);
  const pulse = 0.72 + Math.sin(time * 3) * 0.28;

  const glow = ctx.createRadialGradient(cx, py + cell / 2, 2, cx, py + cell / 2, cell * 1.5);
  glow.addColorStop(0, unlocked ? `rgba(246, 201, 90, ${0.65 * pulse})` : 'rgba(246, 201, 90, 0.30)');
  glow.addColorStop(1, 'rgba(246, 201, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, py + cell / 2, cell * 1.5, 0, Math.PI * 2); ctx.fill();

  // Light beam: the way out must be findable at thumbnail size.
  const beam = ctx.createLinearGradient(0, 0, 0, py + cell);
  beam.addColorStop(0, 'rgba(255, 210, 62, 0)');
  beam.addColorStop(1, `rgba(255, 210, 62, ${0.5 * pulse})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.16, 0);
  ctx.lineTo(cx + cell * 0.16, 0);
  ctx.lineTo(cx + cell * 0.55, py + cell);
  ctx.lineTo(cx - cell * 0.55, py + cell);
  ctx.closePath();
  ctx.fill();

  // Arched brass gate, taller than one cell so the way out reads at a glance.
  const w = cell * 1.3, h = cell * 1.85;
  const gx = cx - w / 2, gy = py + cell - h;
  ctx.fillStyle = unlocked ? '#ffe9a8' : '#3a6b4e';
  ctx.beginPath();
  ctx.moveTo(gx, gy + h);
  ctx.lineTo(gx, gy + w / 2);
  ctx.arc(cx, gy + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(gx + w, gy + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(3, cell * 0.1);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = Math.max(2, cell * 0.05);
  for (let i = 1; i < 4; i++) {
    const bx = gx + (w / 4) * i;
    ctx.beginPath();
    ctx.moveTo(bx, gy + h);
    ctx.lineTo(bx, gy + w / 2 - Math.sqrt(Math.max(0, (w / 2) ** 2 - (bx - cx) ** 2)) + 3);
    ctx.stroke();
  }
  if (unlocked) {
    ctx.fillStyle = 'rgba(255, 255, 240, 0.85)';
    ctx.beginPath();
    ctx.ellipse(cx, gy + h * 0.62, w * 0.2, h * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Seed lock: the count the keeper still owes, on the gate itself.
    ctx.fillStyle = PALETTE.brassDark;
    roundRect(ctx, cx - cell * 0.34, gy + h * 0.48, cell * 0.68, cell * 0.42, cell * 0.1);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassLight;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `700 ${Math.max(13, cell * 0.34)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${run.seedsHeld}/${run.wing.seeds}`, cx, gy + h * 0.48 + cell * 0.22);
  }
  ctx.font = `900 ${Math.max(20, cell * 0.56)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(4, 20, 12, 0.95)';
  ctx.strokeText('EXIT', Math.min(cx, originX + layout.width - cell * 0.85), gy - cell * 0.3);
  ctx.fillStyle = PALETTE.brassLight;
  ctx.fillText('EXIT', Math.min(cx, originX + layout.width - cell * 0.85), gy - cell * 0.3);
}

function drawWalls(ctx, run, layout) {
  const { cell, originX, originY } = layout;
  const thickness = Math.max(7, cell * 0.36);
  ctx.lineCap = 'round';

  const segments = [];
  for (let y = 0; y < run.maze.rows; y++) for (let x = 0; x < run.maze.cols; x++) {
    const walls = run.maze.walls[y][x];
    const px = originX + x * cell, py = originY + y * cell;
    if (walls & 1) segments.push([px, py, px + cell, py]);
    if (walls & 8) segments.push([px, py, px, py + cell]);
    if (y === run.maze.rows - 1 && (walls & 4)) segments.push([px, py + cell, px + cell, py + cell]);
    if (x === run.maze.cols - 1 && (walls & 2)) segments.push([px + cell, py, px + cell, py + cell]);
  }

  for (const [x1, y1, x2, y2] of segments) {
    ctx.strokeStyle = PALETTE.hedgeDark;
    ctx.lineWidth = thickness + 3;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = PALETTE.hedge;
    ctx.lineWidth = thickness;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = PALETTE.hedgeLight;
    ctx.lineWidth = thickness * 0.45;
    ctx.beginPath(); ctx.moveTo(x1, y1 - thickness * 0.14); ctx.lineTo(x2, y2 - thickness * 0.14); ctx.stroke();
  }
  // Leaf speckle along hedges, deterministic per segment midpoint.
  ctx.fillStyle = PALETTE.hedgeLeaf;
  for (const [x1, y1, x2, y2] of segments) {
    for (let i = 0; i < 4; i++) {
      const t = hash2(Math.round(x1), Math.round(y1), i);
      const lx = x1 + (x2 - x1) * t + (hash2(i, Math.round(x2), 3) - 0.5) * thickness;
      const ly = y1 + (y2 - y1) * t + (hash2(Math.round(y2), i, 5) - 0.5) * thickness;
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(1.6, cell * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawVineAndRotatingGates(ctx, run, layout, time) {
  const { cell, originX, originY } = layout;
  for (const key of run.maze.vines) {
    if (run.cutVines.has(key)) continue;
    const { ax, ay, bx, by } = parseEdge(key);
    const x1 = originX + (ax + 0.5) * cell, y1 = originY + (ay + 0.5) * cell;
    const x2 = originX + (bx + 0.5) * cell, y2 = originY + (by + 0.5) * cell;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const vertical = ax !== bx;
    ctx.strokeStyle = '#2e6b3e';
    ctx.lineWidth = Math.max(4, cell * 0.16);
    ctx.lineCap = 'round';
    for (let strand = -1; strand <= 1; strand++) {
      ctx.beginPath();
      const offset = strand * cell * 0.16;
      if (vertical) {
        ctx.moveTo(mx + offset, my - cell * 0.55);
        ctx.bezierCurveTo(mx - offset, my - cell * 0.2, mx + offset, my + cell * 0.2, mx - offset, my + cell * 0.55);
      } else {
        ctx.moveTo(mx - cell * 0.55, my + offset);
        ctx.bezierCurveTo(mx - cell * 0.2, my - offset, mx + cell * 0.2, my + offset, mx + cell * 0.55, my - offset);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#57a05e';
    for (let i = 0; i < 8; i++) {
      const t = hash2(ax * 3 + i, ay * 5, i);
      const lx = vertical ? mx + (t - 0.5) * cell * 0.5 : mx + (t - 0.5) * cell * 1.05;
      const ly = vertical ? my + (t - 0.5) * cell * 1.05 : my + (t - 0.5) * cell * 0.5;
      ctx.beginPath();
      ctx.ellipse(lx, ly, cell * 0.11, cell * 0.055, t * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    drawShearsIcon(ctx, mx, my, cell * 0.4, Math.sin(time * 2) * 0.12);
  }

  const open = rotatingOpen(run);
  for (const key of run.maze.rotating) {
    const { ax, ay, bx, by } = parseEdge(key);
    const mx = originX + ((ax + bx) / 2 + 0.5) * cell;
    const my = originY + ((ay + by) / 2 + 0.5) * cell;
    const vertical = ax !== bx;
    ctx.save();
    ctx.translate(mx, my);
    // The hedge segment swings aside while open, blocks while shut.
    const swing = open ? 0.9 : 0;
    ctx.rotate(vertical ? swing : Math.PI / 2 + swing);
    ctx.fillStyle = PALETTE.hedge;
    roundRect(ctx, -cell * 0.11, -cell * 0.55, cell * 0.22, cell * 1.1, cell * 0.1);
    ctx.fill();
    ctx.fillStyle = PALETTE.hedgeLeaf;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc((hash2(ax, i, ay) - 0.5) * cell * 0.16, -cell * 0.45 + i * cell * 0.18,
        Math.max(2, cell * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Brass post + countdown ring so timing the gate is a readable skill.
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath(); ctx.arc(mx, my, Math.max(4, cell * 0.13), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = open ? '#7fd08a' : PALETTE.magenta;
    ctx.lineWidth = Math.max(2.5, cell * 0.07);
    const fraction = gateCountdown(run) / (open ? 4.8 : 3.2);
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(8, cell * 0.24), -Math.PI / 2, -Math.PI / 2 + fraction * Math.PI * 2);
    ctx.stroke();
  }
}

function drawPreviewPath(ctx, run, layout) {
  if (!run.previewPath || run.previewPath.length < 2 || run.phase !== 'playing') return;
  const { cell, originX, originY } = layout;
  run.previewPath.forEach((step, index) => {
    if (index === 0) return;
    const cx = originX + (step.x + 0.5) * cell;
    const cy = originY + (step.y + 0.5) * cell;
    ctx.fillStyle = PALETTE.coral;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(5, cell * 0.19), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  const target = run.previewPath[run.previewPath.length - 1];
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(originX + (target.x + 0.5) * cell, originY + (target.y + 0.5) * cell, cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
}

function drawKeeper(ctx, run, layout) {
  const { cell, originX, originY } = layout;
  const pos = playerRenderPos(run);
  const cx = originX + pos.x * cell;
  const cy = originY + pos.y * cell - pos.bob * cell;
  const s = cell;

  ctx.fillStyle = 'rgba(10, 30, 22, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, originY + pos.y * cell + s * 0.34, s * 0.3, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Coral ring: the keeper must be findable at contact-sheet size.
  ctx.strokeStyle = PALETTE.coral;
  ctx.lineWidth = Math.max(4, s * 0.13);
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.05, s * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(247, 236, 208, 0.85)';
  ctx.lineWidth = Math.max(1.2, s * 0.035);
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.05, s * 0.6, 0, Math.PI * 2);
  ctx.stroke();

  const flip = run.player.facing === 'west' ? -1 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip, 1);
  // Coral coat, cream hat: the keeper pops against hedge and stone alike.
  ctx.fillStyle = PALETTE.coralDark;
  roundRect(ctx, -s * 0.2, -s * 0.02, s * 0.4, s * 0.38, s * 0.12);
  ctx.fill();
  ctx.fillStyle = PALETTE.coral;
  roundRect(ctx, -s * 0.17, -s * 0.06, s * 0.34, s * 0.34, s * 0.11);
  ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(-s * 0.05, -s * 0.02, s * 0.1, s * 0.3);
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath(); ctx.arc(s * 0.07, -s * 0.21, s * 0.028, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath(); ctx.ellipse(0, -s * 0.34, s * 0.3, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8d9ae';
  roundRect(ctx, -s * 0.17, -s * 0.52, s * 0.34, s * 0.2, s * 0.07);
  ctx.fill();
  ctx.fillStyle = '#5d7a2e';
  ctx.fillRect(-s * 0.17, -s * 0.38, s * 0.34, s * 0.06);
  // Watering can in the leading hand.
  ctx.fillStyle = '#8fb8ad';
  roundRect(ctx, s * 0.2, s * 0.08, s * 0.22, s * 0.18, s * 0.04);
  ctx.fill();
  ctx.strokeStyle = '#8fb8ad';
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(s * 0.42, s * 0.12);
  ctx.lineTo(s * 0.58, s * 0.02);
  ctx.stroke();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.arc(s * 0.6, 0, s * 0.06, 0, Math.PI * 2); ctx.fill();
  // Boots.
  ctx.fillStyle = '#4a3220';
  const stride = run.player.moveT < 1 ? Math.sin(run.player.bobPhase) * s * 0.09 : 0;
  roundRect(ctx, -s * 0.16 + stride, s * 0.34, s * 0.15, s * 0.09, s * 0.03); ctx.fill();
  roundRect(ctx, s * 0.02 - stride, s * 0.34, s * 0.15, s * 0.09, s * 0.03); ctx.fill();
  ctx.restore();

  if (run.shears > 0) drawShearsIcon(ctx, cx + s * 0.42, cy - s * 0.42, s * 0.34, 0.4);
}

function drawParticles(ctx, run, layout) {
  const { cell, originX, originY } = layout;
  for (const particle of run.particles) {
    const px = originX + particle.x * cell;
    const py = originY + particle.y * cell;
    const alpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(px, py);
    ctx.rotate(particle.spin);
    const size = particle.size * cell;
    if (particle.kind === 'petal') {
      ctx.fillStyle = hash2(Math.round(px), Math.round(py)) > 0.5 ? '#f6c95a' : '#f2a7c3';
      ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    } else if (particle.kind === 'leaf') {
      ctx.fillStyle = '#57a05e';
      ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (particle.kind === 'thorn') {
      ctx.fillStyle = PALETTE.magenta;
      ctx.beginPath(); ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2); ctx.fill();
    } else if (particle.kind === 'spark') {
      ctx.fillStyle = '#bfe8d8';
      ctx.fillRect(-size, -1.5, size * 2, 3);
      ctx.fillRect(-1.5, -size, 3, size * 2);
    } else {
      ctx.fillStyle = 'rgba(231, 220, 195, 0.8)';
      ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawMazeScene(ctx, run, time) {
  const layout = mazeLayout(run);
  // Brass frame around the maze bed.
  ctx.fillStyle = 'rgba(6, 20, 16, 0.72)';
  roundRect(ctx, MAZE_AREA.x - 10, MAZE_AREA.y - 10, MAZE_AREA.width + 20, MAZE_AREA.height + 20, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242, 205, 116, 0.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, MAZE_AREA.x - 5, MAZE_AREA.y - 5, MAZE_AREA.width + 10, MAZE_AREA.height + 10, 14);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(layout.originX, layout.originY, layout.width, layout.height);
  ctx.clip();
  drawFloor(ctx, run, layout);
  drawDeadEndPlanters(ctx, run, layout);
  drawThorns(ctx, run, layout);
  drawPreviewPath(ctx, run, layout);
  drawSeedsAndShears(ctx, run, layout, time);
  drawWalls(ctx, run, layout);
  drawExitGate(ctx, run, layout, time);
  drawVineAndRotatingGates(ctx, run, layout, time);
  drawKeeper(ctx, run, layout);
  drawParticles(ctx, run, layout);
  ctx.restore();
  return layout;
}

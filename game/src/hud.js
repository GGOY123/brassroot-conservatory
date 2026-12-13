// Right-hand panel: title, timer and step counters, seed and shears state,
// stamina, and the map that fills in as the keeper explores. Overlays for
// title, help, pause, wing-clear and the win screen live here too.

import { STAGE, PANEL, PALETTE, FONT, MONO } from './config.js';
import { cellKey } from './maze-gen.js';
import { formatTime, exitUnlocked, starRating } from './state.js';
import { drawShearsIcon } from './render.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMinimap(ctx, run, x, y, width, time) {
  const cellW = width / run.maze.cols;
  const cellH = cellW;
  const height = cellH * run.maze.rows;
  ctx.fillStyle = PALETTE.fog;
  roundRect(ctx, x - 6, y - 6, width + 12, height + 12, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let cy = 0; cy < run.maze.rows; cy++) for (let cx = 0; cx < run.maze.cols; cx++) {
    if (!run.explored.has(cellKey(cx, cy))) continue;
    ctx.fillStyle = '#f2dfae';
    ctx.fillRect(x + cx * cellW, y + cy * cellH, cellW, cellH);
  }
  // Explored walls, so the filled map still reads as a maze.
  ctx.strokeStyle = '#06351d';
  ctx.lineWidth = Math.max(1.6, cellW * 0.34);
  ctx.beginPath();
  for (let cy = 0; cy < run.maze.rows; cy++) for (let cx = 0; cx < run.maze.cols; cx++) {
    if (!run.explored.has(cellKey(cx, cy))) continue;
    const walls = run.maze.walls[cy][cx];
    const px = x + cx * cellW, py = y + cy * cellH;
    if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cellW, py); }
    if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellH); }
    if (walls & 4) { ctx.moveTo(px, py + cellH); ctx.lineTo(px + cellW, py + cellH); }
    if (walls & 2) { ctx.moveTo(px + cellW, py); ctx.lineTo(px + cellW, py + cellH); }
  }
  ctx.stroke();

  for (const seed of run.maze.seeds) {
    if (seed.taken || !seed.seen) continue;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x + (seed.x + 0.5) * cellW, y + (seed.y + 0.5) * cellH, Math.max(2.5, cellW * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const key of run.deadEndsFound) {
    const [dx, dy] = key.split(',').map(Number);
    ctx.strokeStyle = 'rgba(120, 20, 67, 0.8)';
    ctx.lineWidth = 1.6;
    const px = x + (dx + 0.5) * cellW, py = y + (dy + 0.5) * cellH, r = cellW * 0.28;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }

  // The exit is always marked: the way out is worth finding, not guessing.
  const ex = Math.min(x + width - 7, Math.max(x + 7, x + (run.maze.exit.x + 0.5) * cellW));
  const ey = Math.min(y + height - 7, Math.max(y + 7, y + (run.maze.exit.y + 0.5) * cellH));
  const pulse = 1 + Math.sin(time * 3) * 0.18;
  ctx.fillStyle = exitUnlocked(run) ? '#ffe9a8' : PALETTE.gold;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(4, cellW * 0.52) * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 ${Math.max(8, cellW * 0.62)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('E', ex, ey + 0.5);

  const px = x + (run.player.cx + 0.5) * cellW;
  const py = y + (run.player.cy + 0.5) * cellH;
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.5, cellW * 0.42), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 2;
  ctx.stroke();

  return height;
}

export function drawPanel(ctx, run, time) {
  ctx.fillStyle = 'rgba(10, 32, 26, 0.88)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = 3;
  ctx.stroke();

  const left = PANEL.x + 22;
  const right = PANEL.x + PANEL.width - 22;
  let y = PANEL.y + 34;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.brassLight;
  ctx.font = `800 25px ${FONT}`;
  ctx.fillText('BRASSROOT', left, y);
  y += 27;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 25px ${FONT}`;
  ctx.fillText('CONSERVATORY', left, y);
  y += 30;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(`Wing ${run.wingIndex + 1} of 3 — ${run.wing.name}`, left, y);
  y += 26;

  // Timed and counted: the two numbers every run is judged by, kept huge.
  ctx.fillStyle = 'rgba(246, 201, 90, 0.10)';
  roundRect(ctx, left, y, right - left, 78, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(199, 149, 60, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('TIME', left + 14, y + 18);
  ctx.fillText('STEPS', left + 188, y + 18);
  ctx.fillStyle = run.penaltyFlash > 0 ? '#ff7d9c' : PALETTE.cream;
  ctx.font = `800 40px ${MONO}`;
  ctx.fillText(formatTime(run.time), left + 12, y + 54);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText(String(run.steps), left + 186, y + 56);
  if (run.penaltyFlash > 0) {
    ctx.fillStyle = '#ff7d9c';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText('+5s', left + 118, y + 30);
  }
  y += 92;

  // Seeds and shears: what the gate wants, and the tool that changes routes.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('SUN-SEEDS FOR THE GATE', left, y);
  y += 24;
  for (let i = 0; i < run.wing.seeds; i++) {
    const cx = left + 18 + i * 44;
    const held = i < run.seedsHeld;
    if (held) {
      const glow = ctx.createRadialGradient(cx, y, 2, cx, y, 26);
      glow.addColorStop(0, 'rgba(246, 201, 90, 0.8)');
      glow.addColorStop(1, 'rgba(246, 201, 90, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, y, 26, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = held ? PALETTE.gold : '#2c4a3e';
    ctx.beginPath(); ctx.arc(cx, y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = held ? PALETTE.brassDark : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (held) {
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(cx - 4, y - 5, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = exitUnlocked(run) ? '#9fe8a8' : PALETTE.muted;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(exitUnlocked(run) ? 'Gate OPEN' : `${run.seedsHeld}/${run.wing.seeds}`, left + 18 + run.wing.seeds * 44, y);
  y += 34;

  drawShearsIcon(ctx, left + 16, y, 30, -0.4);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(run.shears > 0
    ? `Shears ready — ${run.shears} cut${run.shears > 1 ? 's' : ''}`
    : (run.maze.shearsPickup.taken ? 'Shears spent' : 'Shears hidden in the maze'), left + 42, y);
  y += 30;

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('DASH (SHIFT)', left, y);
  y += 14;
  ctx.fillStyle = '#2c4a3e';
  roundRect(ctx, left, y, right - left, 10, 5);
  ctx.fill();
  ctx.fillStyle = run.stamina > 0.25 ? '#7fd08a' : '#e8b34b';
  if (run.stamina > 0.01) {
    roundRect(ctx, left, y, (right - left) * run.stamina, 10, 5);
    ctx.fill();
  }
  y += 34;

  ctx.fillStyle = PALETTE.brassLight;
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('MAP — FILLS AS YOU EXPLORE', left, y);
  y += 16;
  const mapWidth = Math.min(right - left - 12, 148 * run.maze.cols / run.maze.rows);
  const mapHeight = drawMinimap(ctx, run, left + 6, y, mapWidth, time);
  y += mapHeight + 24;

  y = PANEL.y + PANEL.height - 58;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13.5px ${FONT}`;
  const controls = [
    'WASD / arrows — walk    Shift — dash',
    'Click a corridor — pathfind there',
    'P pause · H help · R restart · M mute',
  ];
  for (const line of controls) {
    if (y > PANEL.y + PANEL.height - 16) break;
    ctx.fillText(line, left, y);
    y += 19;
  }
}

export function drawToast(ctx, run) {
  if (!run.toast || run.time > run.toast.until || run.phase === 'title') return;
  const colors = { info: '#d9e6e2', good: '#9fe8a8', warn: '#f2cd74', bad: '#ff7d9c' };
  ctx.font = `700 21px ${FONT}`;
  const width = ctx.measureText(run.toast.text).width + 44;
  const x = (STAGE.width - width) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(8, 26, 21, 0.92)';
  roundRect(ctx, x, y, width, 40, 20);
  ctx.fill();
  ctx.strokeStyle = colors[run.toast.kind] || colors.info;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = colors[run.toast.kind] || colors.info;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(run.toast.text, STAGE.width / 2, y + 21);
}

function overlayCard(ctx, width, height) {
  ctx.fillStyle = 'rgba(4, 14, 11, 0.62)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const x = (STAGE.width - width) / 2;
  const y = (STAGE.height - height) / 2;
  ctx.fillStyle = 'rgba(12, 38, 30, 0.96)';
  roundRect(ctx, x, y, width, height, 22);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 3;
  ctx.stroke();
  return { x, y };
}

export function drawOverlays(ctx, run, time) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (run.phase === 'title') {
    const { x, y } = overlayCard(ctx, 720, 430);
    const cx = STAGE.width / 2;
    ctx.fillStyle = PALETTE.brassLight;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText('BRASSROOT', cx, y + 66);
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText('CONSERVATORY', cx, y + 124);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 21px ${FONT}`;
    ctx.fillText('Gather the sun-seeds, cut through the vines,', cx, y + 178);
    ctx.fillText('and open the exit gate in all three wings.', cx, y + 206);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText('WASD / arrows walk · Shift dash · click to pathfind', cx, y + 252);
    ctx.fillText('Thorns add 5 seconds. Hedge gates swing on a timer.', cx, y + 280);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 24px ${FONT}`;
    if (Math.sin(time * 3) > -0.35) ctx.fillText('Click or press Enter to start', cx, y + 348);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('Every run is timed and counted.', cx, y + 390);
    void x;
  }

  if (run.phase === 'help') {
    const { y } = overlayCard(ctx, 680, 440);
    const cx = STAGE.width / 2;
    ctx.fillStyle = PALETTE.brassLight;
    ctx.font = `800 36px ${FONT}`;
    ctx.fillText('HOW TO PLAY', cx, y + 52);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 19px ${FONT}`;
    const lines = [
      'Collect every sun-seed in the wing to unlock the EXIT gate.',
      'Pruning shears cut vine gates — shortcuts through the hedge.',
      'Thorn patches add +5 seconds and slow you down.',
      'Rotating hedge gates open and shut every 8 seconds;',
      'the ring on the brass post counts down.',
      'The map fills in as you explore; dead ends are marked.',
      '',
      'WASD / arrows — walk    Shift — dash (stamina)',
      'Hover shows the route, click walks it.',
      'P pause · R restart · M mute · H close help',
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, y + 104 + i * 30));
  }

  if (run.phase === 'paused') {
    const { y } = overlayCard(ctx, 440, 190);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `800 42px ${FONT}`;
    ctx.fillText('PAUSED', STAGE.width / 2, y + 66);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('Press P to keep exploring', STAGE.width / 2, y + 124);
  }

  if (run.phase === 'wing-clear') {
    const { y } = overlayCard(ctx, 620, 260);
    const cx = STAGE.width / 2;
    ctx.fillStyle = '#9fe8a8';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(`${run.wing.name} cleared!`, cx, y + 66);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`Time ${formatTime(run.time)} · Steps ${run.steps}`, cx, y + 124);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('The next wing is bigger, and thornier…', cx, y + 176);
    ctx.fillText('Click or press Enter to continue', cx, y + 212);
  }

  if (run.phase === 'win') {
    const { y } = overlayCard(ctx, 700, 470);
    const cx = STAGE.width / 2;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 46px ${FONT}`;
    ctx.fillText('THE GLASS HEART BLOOMS!', cx, y + 62);
    const stars = starRating(run);
    for (let i = 0; i < 3; i++) {
      const sx = cx + (i - 1) * 84;
      ctx.fillStyle = i < stars ? PALETTE.gold : '#2c4a3e';
      ctx.font = `800 64px ${FONT}`;
      ctx.fillText('★', sx, y + 140);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(`Total time  ${formatTime(run.totalTime)}`, cx, y + 212);
    ctx.fillText(`Total steps  ${run.totalSteps}`, cx, y + 252);
    ctx.fillText(`Thorn hits  ${run.thornHits}`, cx, y + 292);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    const wingLine = run.wingTimes.map((t, i) => `Wing ${i + 1} ${formatTime(t || 0)}`).join('   ·   ');
    ctx.fillText(wingLine, cx, y + 338);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 23px ${FONT}`;
    if (Math.sin(time * 3) > -0.35) ctx.fillText('Click or press Enter to play again', cx, y + 402);
  }
}

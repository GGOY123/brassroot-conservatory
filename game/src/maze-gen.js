// Seeded maze generation for the three conservatory wings. Every wing is
// solvable without tools: vine gates only ever open shortcuts through walls,
// so the shears change the route but never gate progress.

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, bit: 8, opposite: 2 },
];

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export const cellKey = (x, y) => `${x},${y}`;

// Canonical key for the edge between two adjacent cells, order-independent.
export function edgeKey(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;
}

export function parseEdge(key) {
  const [a, b] = key.split('|');
  const [ax, ay] = a.split(',').map(Number);
  const [bx, by] = b.split(',').map(Number);
  return { ax, ay, bx, by };
}

function carvePassages(cols, rows, rng) {
  const walls = Array.from({ length: rows }, () => new Array(cols).fill(15));
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const stack = [{ x: 0, y: rows - 1 }];
  visited[rows - 1][0] = true;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny][nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
    walls[cell.y][cell.x] &= ~dir.bit;
    walls[ny][nx] &= ~dir.opposite;
    visited[ny][nx] = true;
    stack.push({ x: nx, y: ny });
  }
  return walls;
}

function knockOutLoops(walls, cols, rows, fraction, rng) {
  // A few loops keep a wrong turn from always meaning a long backtrack.
  const candidates = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (x + 1 < cols && (walls[y][x] & 2)) candidates.push({ x, y, dir: DIRS[1] });
    if (y + 1 < rows && (walls[y][x] & 4)) candidates.push({ x, y, dir: DIRS[2] });
  }
  const count = Math.floor(candidates.length * fraction);
  for (let i = 0; i < count && candidates.length; i++) {
    const pick = candidates.splice(Math.floor(rng() * candidates.length), 1)[0];
    walls[pick.y][pick.x] &= ~pick.dir.bit;
    walls[pick.y + pick.dir.dy][pick.x + pick.dir.dx] &= ~pick.dir.opposite;
  }
}

export function openNeighbors(maze, x, y) {
  const result = [];
  for (const dir of DIRS) {
    if (maze.walls[y][x] & dir.bit) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows) result.push({ x: nx, y: ny, dir });
  }
  return result;
}

export function bfsDistances(maze, start) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const queue = [start];
  while (queue.length) {
    const cell = queue.shift();
    const d = dist.get(cellKey(cell.x, cell.y));
    for (const next of openNeighbors(maze, cell.x, cell.y)) {
      const key = cellKey(next.x, next.y);
      if (!dist.has(key)) { dist.set(key, d + 1); queue.push(next); }
    }
  }
  return dist;
}

function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (openNeighbors(maze, x, y).length === 1) ends.push({ x, y });
  }
  return ends;
}

function pickSpread(candidates, count, dist, rng, minGap) {
  // Farthest-first with jitter, so rewards sit in different corners.
  const sorted = [...candidates].sort((a, b) =>
    (dist.get(cellKey(b.x, b.y)) + rng() * 6) - (dist.get(cellKey(a.x, a.y)) + rng() * 6));
  const picked = [];
  for (const cell of sorted) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= minGap)) picked.push(cell);
  }
  for (const cell of sorted) {
    if (picked.length >= count) break;
    if (!picked.includes(cell)) picked.push(cell);
  }
  return picked;
}

function placeVineGates(maze, count, dist, rng) {
  // A vine gate seals a wall between cells that are far apart by corridor,
  // so cutting it is a real shortcut rather than decoration.
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    for (const dir of [DIRS[1], DIRS[2]]) {
      const nx = x + dir.dx, ny = y + dir.dy;
      if (nx >= maze.cols || ny >= maze.rows) continue;
      if (!(maze.walls[y][x] & dir.bit)) continue;
      const saving = Math.abs((dist.get(cellKey(x, y)) ?? 0) - (dist.get(cellKey(nx, ny)) ?? 0));
      if (saving >= 8) candidates.push({ key: edgeKey(x, y, nx, ny), saving: saving + rng() * 4 });
    }
  }
  candidates.sort((a, b) => b.saving - a.saving);
  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= count) break;
    const edge = parseEdge(cand.key);
    const far = picked.every((key) => {
      const other = parseEdge(key);
      return Math.abs(other.ax - edge.ax) + Math.abs(other.ay - edge.ay) >= 6;
    });
    if (far) picked.push(cand.key);
  }
  return new Set(picked);
}

function placeRotatingGates(maze, count, start, exit, rng) {
  const passages = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    for (const dir of [DIRS[1], DIRS[2]]) {
      const nx = x + dir.dx, ny = y + dir.dy;
      if (nx >= maze.cols || ny >= maze.rows) continue;
      if (maze.walls[y][x] & dir.bit) continue;
      const nearEnds = [start, exit].some((p) =>
        Math.abs(p.x - x) + Math.abs(p.y - y) <= 2 || Math.abs(p.x - nx) + Math.abs(p.y - ny) <= 2);
      if (!nearEnds) passages.push(edgeKey(x, y, nx, ny));
    }
  }
  const picked = [];
  while (picked.length < count && passages.length) {
    picked.push(passages.splice(Math.floor(rng() * passages.length), 1)[0]);
  }
  return new Set(picked);
}

export function generateWing(wing, seed) {
  const rng = makeRng(seed * 7919 + wing.cols * 131 + wing.rows * 17);
  const walls = carvePassages(wing.cols, wing.rows, rng);
  knockOutLoops(walls, wing.cols, wing.rows, wing.loops, rng);
  const maze = { cols: wing.cols, rows: wing.rows, walls };
  const start = { x: 0, y: wing.rows - 1 };
  const dist = bfsDistances(maze, start);

  let exit = start, best = -1;
  for (const [key, d] of dist) {
    if (d > best) { best = d; const [x, y] = key.split(',').map(Number); exit = { x, y }; }
  }

  const ends = deadEnds(maze).filter((c) =>
    !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y) &&
    (dist.get(cellKey(c.x, c.y)) ?? 0) >= 6);
  const seeds = pickSpread(ends, wing.seeds, dist, rng, 5)
    .map((c) => ({ x: c.x, y: c.y, taken: false, seen: false }));

  const occupied = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y),
    ...seeds.map((s) => cellKey(s.x, s.y))]);
  const shearSpots = ends.filter((c) => !occupied.has(cellKey(c.x, c.y)) &&
    (dist.get(cellKey(c.x, c.y)) ?? 0) >= 4 && (dist.get(cellKey(c.x, c.y)) ?? 0) <= best * 0.7);
  const shearsPickup = shearSpots.length
    ? { ...shearSpots[Math.floor(rng() * shearSpots.length)], taken: false }
    : { x: 1, y: wing.rows - 1, taken: false };
  occupied.add(cellKey(shearsPickup.x, shearsPickup.y));

  const thornSpots = [];
  for (let y = 0; y < wing.rows; y++) for (let x = 0; x < wing.cols; x++) {
    if (occupied.has(cellKey(x, y))) continue;
    if ((dist.get(cellKey(x, y)) ?? 0) < 5) continue;
    if (openNeighbors(maze, x, y).length >= 2) thornSpots.push({ x, y });
  }
  const thorns = pickSpread(thornSpots, wing.thorns, dist, rng, 4)
    .map((c) => ({ x: c.x, y: c.y, active: true }));

  const vines = placeVineGates(maze, wing.vines, dist, rng);
  const rotating = placeRotatingGates(maze, wing.rotating, start, exit, rng);

  return { ...maze, start, exit, seeds, shearsPickup, thorns, vines, rotating, solutionLength: best };
}

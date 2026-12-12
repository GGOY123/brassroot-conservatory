// A* over maze cells. The caller decides which edges are passable right now
// (closed vine gates and shut rotating hedges are walls to the path preview),
// so the dotted route the player sees is always a route they can really walk.

import { DIRS, cellKey, edgeKey } from './maze-gen.js';

export function findPath(maze, from, to, edgePassable) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const open = [{ x: from.x, y: from.y, g: 0, f: 0 }];
  const cameFrom = new Map();
  const gScore = new Map([[cellKey(from.x, from.y), 0]]);
  const heuristic = (x, y) => Math.abs(x - to.x) + Math.abs(y - to.y);

  while (open.length) {
    let bestIndex = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestIndex].f) bestIndex = i;
    const current = open.splice(bestIndex, 1)[0];
    if (current.x === to.x && current.y === to.y) {
      const path = [{ x: current.x, y: current.y }];
      let key = cellKey(current.x, current.y);
      while (cameFrom.has(key)) {
        const prev = cameFrom.get(key);
        path.unshift({ x: prev.x, y: prev.y });
        key = cellKey(prev.x, prev.y);
      }
      return path;
    }
    for (const dir of DIRS) {
      const nx = current.x + dir.dx, ny = current.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      const isWall = (maze.walls[current.y][current.x] & dir.bit) !== 0;
      if (!edgePassable(current.x, current.y, nx, ny, isWall)) continue;
      const tentative = current.g + 1;
      const key = cellKey(nx, ny);
      if (tentative < (gScore.get(key) ?? Infinity)) {
        gScore.set(key, tentative);
        cameFrom.set(key, { x: current.x, y: current.y });
        open.push({ x: nx, y: ny, g: tentative, f: tentative + heuristic(nx, ny) });
      }
    }
  }
  return null;
}

// Edge rule shared by movement, preview and tests: open passages pass,
// vine gates pass only once cut (or when the keeper carries shears and the
// caller wants the "cut through" route), rotating hedges pass while open.
export function makeEdgeRule(maze, cutVines, rotatingOpen, shearsAvailable) {
  return (ax, ay, bx, by, isWall) => {
    const key = edgeKey(ax, ay, bx, by);
    if (maze.vines.has(key)) return cutVines.has(key) || shearsAvailable;
    if (isWall) return false;
    if (maze.rotating.has(key)) return rotatingOpen;
    return true;
  };
}

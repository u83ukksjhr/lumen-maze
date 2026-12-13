// Depth-first-backtracker mazes plus a handful of extra carved walls, producing small loops so
// there is never one forced route. The grid is a plain array of four-wall cells; all queries are
// pure functions so pathfinding, lighting and rendering share the same truth.

import { shuffle } from './random.js';

export const DIRECTIONS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function wallForDelta(dx, dy) {
  if (dx === 1) return 'e';
  if (dx === -1) return 'w';
  if (dy === 1) return 's';
  if (dy === -1) return 'n';
  return null;
}

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function hasWall(maze, x, y, wall) {
  if (!inBounds(maze, x, y)) return true;
  return maze.cells[cellIndex(maze, x, y)][wall];
}

export function degree(maze, x, y) {
  let count = 0;
  for (const dir of DIRECTIONS) {
    if (!hasWall(maze, x, y, dir.wall)) count += 1;
  }
  return count;
}

export function openNeighbors(maze, x, y) {
  const result = [];
  for (const dir of DIRECTIONS) {
    if (hasWall(maze, x, y, dir.wall)) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inBounds(maze, nx, ny)) result.push({ x: nx, y: ny, dx: dir.dx, dy: dir.dy, wall: dir.wall });
  }
  return result;
}

function removeWall(cells, cols, x, y, dx, dy) {
  const here = cells[y * cols + x];
  const there = cells[(y + dy) * cols + x + dx];
  const a = wallForDelta(dx, dy);
  const b = wallForDelta(-dx, -dy);
  here[a] = false;
  there[b] = false;
}

export function createMaze(cols, rows, random) {
  const cells = Array.from({ length: cols * rows }, () => ({ n: true, e: true, s: true, w: true }));
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const candidates = [];
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (visited[ny * cols + nx]) continue;
      candidates.push({ x: nx, y: ny, dx: dir.dx, dy: dir.dy });
    }
    if (candidates.length === 0) {
      stack.pop();
      continue;
    }
    const next = candidates[Math.floor(random() * candidates.length)];
    removeWall(cells, cols, current.x, current.y, next.dx, next.dy);
    visited[next.y * cols + next.x] = 1;
    stack.push({ x: next.x, y: next.y });
  }

  // Extra edges turn the spanning tree into a maze with several useful loops. Interior walls only.
  const removable = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (x + 1 < cols && cells[y * cols + x].e) removable.push({ x, y, dx: 1, dy: 0 });
      if (y + 1 < rows && cells[y * cols + x].s) removable.push({ x, y, dx: 0, dy: 1 });
    }
  }
  shuffle(random, removable);
  const loops = Math.max(3, Math.floor(cols * rows * 0.025));
  for (let index = 0; index < Math.min(loops, removable.length); index += 1) {
    const wall = removable[index];
    removeWall(cells, cols, wall.x, wall.y, wall.dx, wall.dy);
  }

  return {
    cols,
    rows,
    cells,
    start: { x: 0, y: rows - 1 },
    exit: { x: cols - 1, y: 0 },
  };
}

/** True when the two cells share an open edge. */
export function connected(maze, a, b) {
  if (a.x === b.x && Math.abs(a.y - b.y) === 1) return !hasWall(maze, a.x, a.y, b.y > a.y ? 's' : 'n');
  if (a.y === b.y && Math.abs(a.x - b.x) === 1) return !hasWall(maze, a.x, a.y, b.x > a.x ? 'e' : 'w');
  return false;
}

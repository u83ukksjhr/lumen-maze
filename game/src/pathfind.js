// Breadth-first search for the mouse's walk commands and the deterministic shot autopilot.

import { DIRECTIONS, cellIndex, hasWall, inBounds } from './maze.js';

function search(maze, start, goals) {
  if (!inBounds(maze, start.x, start.y)) return null;
  const size = maze.cols * maze.rows;
  const previous = new Int32Array(size);
  previous.fill(-1);
  const seen = new Uint8Array(size);
  const queue = new Int32Array(size);
  const startIndex = cellIndex(maze, start.x, start.y);
  const goalSet = new Set(goals.map((cell) => cellIndex(maze, cell.x, cell.y)));
  let head = 0;
  let tail = 0;
  queue[tail++] = startIndex;
  seen[startIndex] = 1;
  let found = goalSet.has(startIndex) ? startIndex : -1;

  while (head < tail && found === -1) {
    const current = queue[head++];
    const x = current % maze.cols;
    const y = Math.floor(current / maze.cols);
    for (const dir of DIRECTIONS) {
      if (hasWall(maze, x, y, dir.wall)) continue;
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      const next = ny * maze.cols + nx;
      if (seen[next]) continue;
      seen[next] = 1;
      previous[next] = current;
      if (goalSet.has(next)) {
        found = next;
        break;
      }
      queue[tail++] = next;
    }
  }

  if (found === -1) return null;
  const path = [];
  let index = found;
  while (index !== startIndex) {
    path.push({ x: index % maze.cols, y: Math.floor(index / maze.cols) });
    index = previous[index];
  }
  path.reverse();
  return { path, target: path[path.length - 1] ?? start };
}

export function findPath(maze, start, goal) {
  const result = search(maze, start, [goal]);
  return result === null ? null : result.path;
}

/** Shortest path to whichever target is nearest; returns null when none are reachable. */
export function findPathToNearest(maze, start, targets) {
  if (targets.length === 0) return null;
  return search(maze, start, targets);
}

export function directionBetween(from, to) {
  if (to.x > from.x) return { dx: 1, dy: 0 };
  if (to.x < from.x) return { dx: -1, dy: 0 };
  if (to.y > from.y) return { dx: 0, dy: 1 };
  if (to.y < from.y) return { dx: 0, dy: -1 };
  return { dx: 0, dy: 0 };
}

export function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

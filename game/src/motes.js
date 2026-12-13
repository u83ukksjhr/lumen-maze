// Corridor patrols. Each mote chooses a random open edge when it reaches a cell (avoiding an
// immediate about-face unless it is a dead end), moving at a steady cell-to-cell speed.

import { openNeighbors } from './maze.js';

export function createMote(maze, cell, speed, random) {
  const mote = {
    x: cell.x,
    y: cell.y,
    fromX: cell.x,
    fromY: cell.y,
    toX: cell.x,
    toY: cell.y,
    visualX: cell.x + 0.5,
    visualY: cell.y + 0.5,
    t: 0,
    moving: false,
    speed,
    lastDx: 0,
    lastDy: 0,
    random,
  };
  chooseNext(mote, maze);
  return mote;
}

function chooseNext(mote, maze) {
  let options = openNeighbors(maze, mote.x, mote.y);
  if (options.length > 1 && (mote.lastDx !== 0 || mote.lastDy !== 0)) {
    const forward = options.filter((o) => o.dx !== -mote.lastDx || o.dy !== -mote.lastDy);
    if (forward.length > 0) options = forward;
  }
  if (options.length === 0) return false;
  const next = options[Math.floor(mote.random() * options.length)];
  mote.fromX = mote.x;
  mote.fromY = mote.y;
  mote.toX = next.x;
  mote.toY = next.y;
  mote.lastDx = next.dx;
  mote.lastDy = next.dy;
  mote.t = 0;
  mote.moving = true;
  return true;
}

function updateVisual(mote) {
  const t = mote.moving ? Math.min(1, Math.max(0, mote.t)) : 1;
  mote.visualX = mote.fromX + (mote.toX - mote.fromX) * t + 0.5;
  mote.visualY = mote.fromY + (mote.toY - mote.fromY) * t + 0.5;
}

export function updateMote(mote, maze, dt) {
  let budget = dt * mote.speed;
  if (!mote.moving) chooseNext(mote, maze);
  while (budget > 1e-9) {
    if (!mote.moving) break;
    const remaining = 1 - mote.t;
    if (budget < remaining) {
      mote.t += budget;
      budget = 0;
      break;
    }
    mote.t = 1;
    budget -= remaining;
    mote.x = mote.toX;
    mote.y = mote.toY;
    mote.moving = false;
    if (!chooseNext(mote, maze)) break;
  }
  updateVisual(mote);
}

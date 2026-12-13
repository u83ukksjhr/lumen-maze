// Player state and cell-to-cell interpolation. Movement is always cardinal and starts only when
// the shared maze says the edge is open; game.js owns what happens on arrival.

import { PLAYER } from './config.js';
import { hasWall, wallForDelta } from './maze.js';

export function createPlayer(cell) {
  return {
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
    facingX: 1,
    facingY: 0,
  };
}

function startMove(player, maze, dx, dy) {
  if (dx === 0 && dy === 0) return false;
  if (dx !== 0 && dy !== 0) return false;
  const wall = wallForDelta(dx, dy);
  if (wall === null || hasWall(maze, player.x, player.y, wall)) return false;
  player.fromX = player.x;
  player.fromY = player.y;
  player.toX = player.x + dx;
  player.toY = player.y + dy;
  player.t = 0;
  player.moving = true;
  player.facingX = dx;
  player.facingY = dy;
  return true;
}

function updateVisual(player) {
  if (!player.moving) {
    player.visualX = player.x + 0.5;
    player.visualY = player.y + 0.5;
    return;
  }
  const t = Math.min(1, Math.max(0, player.t));
  player.visualX = player.fromX + (player.toX - player.fromX) * t + 0.5;
  player.visualY = player.fromY + (player.toY - player.fromY) * t + 0.5;
}

/**
 * Advance by one fixed tick. `onArrive(x, y)` runs exactly when a new cell is entered. The held
 * direction is carried over into the next cell, which keeps keyboard movement continuous.
 */
export function updatePlayer(player, maze, dt, dx, dy, onArrive) {
  let budget = dt * PLAYER.speed;
  let moved = 0;
  if (!player.moving && (dx !== 0 || dy !== 0)) startMove(player, maze, dx, dy);

  while (budget > 1e-9) {
    if (!player.moving) break;
    const remaining = 1 - player.t;
    if (budget < remaining) {
      player.t += budget;
      moved += budget;
      budget = 0;
      break;
    }
    player.t = 1;
    moved += remaining;
    budget -= remaining;
    player.x = player.toX;
    player.y = player.toY;
    player.moving = false;
    if (onArrive) onArrive(player.x, player.y);
    if (dx === 0 && dy === 0) break;
    if (!startMove(player, maze, dx, dy)) break;
  }
  updateVisual(player);
  return moved;
}

export function teleportPlayer(player, cell) {
  player.x = cell.x;
  player.y = cell.y;
  player.fromX = cell.x;
  player.fromY = cell.y;
  player.toX = cell.x;
  player.toY = cell.y;
  player.t = 0;
  player.moving = false;
  player.visualX = cell.x + 0.5;
  player.visualY = cell.y + 0.5;
}

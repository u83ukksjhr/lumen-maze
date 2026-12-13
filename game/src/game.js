// Rules and run state, with no drawing and no browser globals. A fixed tick moves the player one
// cell at a time, collects prisms, shrinks the lantern, updates patrols and decides when the exit
// opens or the run ends. Shots drive this exact module with a deterministic autopilot.

import { COLORS, LEVELS, LIGHT, PLAYER, STEP, rankForTime } from './config.js';
import { cellIndex, createMaze, degree } from './maze.js';
import { createMote, updateMote } from './motes.js';
import { createPlayer, teleportPlayer, updatePlayer } from './player.js';
import { createRandom, shuffle } from './random.js';
import { directionBetween, findPath, sameCell } from './pathfind.js';

export const EVENT_PRISM = 1;
export const EVENT_HIT = 2;
export const EVENT_OPEN = 4;
export const EVENT_WIN = 8;

function mixedSeed(seed, salt) {
  let value = (seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0;
  value ^= value >>> 16;
  value = Math.imul(value, 0x7feb352d) >>> 0;
  value ^= value >>> 15;
  return value >>> 0;
}

export function lightRadius(state) {
  const span = Math.max(0, state.levelConfig.lightMax - LIGHT.minRadius);
  return LIGHT.minRadius + span * state.light;
}

function distanceTo(state, cell) {
  const dx = state.player.visualX - (cell.x + 0.5);
  const dy = state.player.visualY - (cell.y + 0.5);
  return Math.hypot(dx, dy);
}

function burst(state, x, y, count, colors, strength = 1) {
  for (let index = 0; index < count; index += 1) {
    const angle = state.effectRandom() * Math.PI * 2;
    const speed = (0.45 + state.effectRandom() * 2.2) * strength;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + state.effectRandom() * 0.85,
      maxLife: 0,
      size: 1.2 + state.effectRandom() * 2.8,
      color: colors[Math.floor(state.effectRandom() * colors.length)],
    });
    const particle = state.particles[state.particles.length - 1];
    particle.maxLife = particle.life;
  }
}

function updateEffects(state, dt) {
  state.clock += dt;
  state.invulnerable = Math.max(0, state.invulnerable - dt);
  state.shake = Math.max(0, state.shake - dt);
  state.flash = Math.max(0, state.flash - dt * 1.8);
  state.openPulse = Math.max(0, state.openPulse - dt);
  for (let index = state.particles.length - 1; index >= 0; index -= 1) {
    const particle = state.particles[index];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.965;
    particle.vy *= 0.965;
    particle.life -= dt;
    if (particle.life <= 0) state.particles.splice(index, 1);
  }
}

function markSeen(state) {
  const radius = lightRadius(state) + 0.35;
  for (const prism of state.prisms) {
    if (!prism.taken && !prism.seen && distanceTo(state, prism) <= radius) prism.seen = true;
  }
}

function placePrisms(state, random) {
  const candidates = [];
  for (let y = 0; y < state.maze.rows; y += 1) {
    for (let x = 0; x < state.maze.cols; x += 1) {
      if ((x === state.maze.start.x && y === state.maze.start.y) || (x === state.maze.exit.x && y === state.maze.exit.y)) continue;
      candidates.push({ x, y, taken: false, seen: false });
    }
  }
  shuffle(random, candidates);
  // One prism sits within sight of the exit; collecting it last makes the door's opening readable.
  const nearIndex = candidates.findIndex((cell) => {
    const distance = Math.abs(cell.x - state.maze.exit.x) + Math.abs(cell.y - state.maze.exit.y);
    return distance >= 2 && distance <= 3;
  });
  if (nearIndex === -1) return candidates.slice(0, state.levelConfig.prisms);
  const nearExit = candidates.splice(nearIndex, 1)[0];
  return [nearExit, ...candidates.slice(0, state.levelConfig.prisms - 1)];
}

function placeMotes(state, random) {
  const candidates = [];
  for (let y = 0; y < state.maze.rows; y += 1) {
    for (let x = 0; x < state.maze.cols; x += 1) {
      const farFromStart = Math.abs(x - state.maze.start.x) + Math.abs(y - state.maze.start.y) > 5;
      const awayFromExit = Math.abs(x - state.maze.exit.x) + Math.abs(y - state.maze.exit.y) > 3;
      if (farFromStart && awayFromExit) candidates.push({ x, y });
    }
  }
  shuffle(random, candidates);
  return candidates.slice(0, state.levelConfig.motes).map((cell) => createMote(state.maze, cell, state.levelConfig.moteSpeed, random));
}

function loadLevel(state, level) {
  const levelConfig = LEVELS[level - 1];
  const mazeRandom = createRandom(mixedSeed(state.seed, level * 3 + 1));
  const patrolRandom = createRandom(mixedSeed(state.seed, level * 3 + 2));
  state.effectRandom = createRandom(mixedSeed(state.seed, level * 3 + 3));
  state.level = level;
  state.levelConfig = levelConfig;
  state.maze = createMaze(levelConfig.cols, levelConfig.rows, mazeRandom);
  state.player = createPlayer(state.maze.start);
  state.prisms = placePrisms(state, mazeRandom);
  state.motes = placeMotes(state, patrolRandom);
  state.visited = new Uint8Array(levelConfig.cols * levelConfig.rows);
  state.visited[cellIndex(state.maze, state.maze.start.x, state.maze.start.y)] = 1;
  state.collected = 0;
  state.exitOpen = false;
  state.light = 1;
  state.levelElapsed = 0;
  state.levelSteps = 0;
  state.invulnerable = PLAYER.startGrace;
  state.lastJunction = { ...state.maze.start };
  state.mousePath = [];
  state.clickTarget = null;
  state.mode = 'playing';
  state.flash = 0;
  state.openPulse = 0;
  state.shake = 0;
  state.particles = [];
  markSeen(state);
}

function collectPrism(state, prism) {
  prism.taken = true;
  prism.seen = true;
  state.collected += 1;
  state.light = Math.min(1, state.light + LIGHT.prismRefill);
  burst(state, prism.x + 0.5, prism.y + 0.5, 15, [COLORS.cyan, COLORS.cyanHot, COLORS.text], 0.7);
  let events = EVENT_PRISM;
  if (state.collected === state.prisms.length) {
    state.exitOpen = true;
    state.openPulse = 1.5;
    burst(state, state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, 34, [COLORS.green, COLORS.cyanHot, COLORS.text], 1.1);
    events |= EVENT_OPEN;
  }
  return events;
}

function enterCell(state, x, y) {
  let events = 0;
  state.steps += 1;
  state.levelSteps += 1;
  const index = cellIndex(state.maze, x, y);
  state.visited[index] = 1;
  if (degree(state.maze, x, y) >= 3) state.lastJunction = { x, y };
  for (const prism of state.prisms) {
    if (!prism.taken && prism.x === x && prism.y === y) events |= collectPrism(state, prism);
  }
  if (state.exitOpen && x === state.maze.exit.x && y === state.maze.exit.y) {
    state.mode = 'clear';
    state.levelsCleared += 1;
    state.flash = 1;
    state.openPulse = 1.5;
    burst(state, x + 0.5, y + 0.5, 72, [COLORS.green, COLORS.cyan, COLORS.amberHot], 1.5);
    events |= EVENT_WIN;
  }
  return events;
}

function hitPlayer(state) {
  state.light = Math.max(0, state.light - LIGHT.hitCost);
  state.invulnerable = PLAYER.invulnerable;
  state.shake = 0.45;
  state.mousePath = [];
  state.clickTarget = null;
  burst(state, state.player.visualX, state.player.visualY, 20, [COLORS.mote, COLORS.amber, COLORS.red], 1.2);
  teleportPlayer(state.player, state.lastJunction);
  return EVENT_HIT;
}

function mouseDirection(state) {
  const path = state.mousePath;
  if (path.length === 0) return { dx: 0, dy: 0 };
  const current = { x: state.player.x, y: state.player.y };
  while (path.length > 0 && sameCell(path[0], current)) path.shift();
  if (path.length === 0) {
    state.clickTarget = null;
    return { dx: 0, dy: 0 };
  }
  return directionBetween(current, path[0]);
}

function afterArrival(state, x, y) {
  if (state.mousePath.length > 0 && state.mousePath[0].x === x && state.mousePath[0].y === y) state.mousePath.shift();
  if (state.mousePath.length === 0) state.clickTarget = null;
  return enterCell(state, x, y);
}

export function createGame(seed) {
  const state = {
    seed: Number(seed) >>> 0,
    level: 1,
    levelConfig: LEVELS[0],
    maze: null,
    player: null,
    prisms: [],
    motes: [],
    visited: new Uint8Array(0),
    collected: 0,
    exitOpen: false,
    light: 1,
    elapsed: 0,
    levelElapsed: 0,
    steps: 0,
    levelSteps: 0,
    levelsCleared: 0,
    invulnerable: 0,
    lastJunction: { x: 0, y: 0 },
    mode: 'playing',
    clock: 0,
    flash: 0,
    openPulse: 0,
    shake: 0,
    particles: [],
    mousePath: [],
    clickTarget: null,
    effectRandom: createRandom(1),
  };

  function startNewRun() {
    state.elapsed = 0;
    state.steps = 0;
    state.levelsCleared = 0;
    state.clock = 0;
    loadLevel(state, 1);
  }

  function startAtLevel(level, options = {}) {
    state.elapsed = options.elapsed ?? 0;
    state.steps = options.steps ?? 0;
    state.levelsCleared = options.levelsCleared ?? level - 1;
    state.clock = options.clock ?? 0;
    loadLevel(state, level);
  }

  function step(dt, dx = 0, dy = 0) {
    if (state.mode !== 'playing') {
      if (state.mode === 'clear') updateEffects(state, dt);
      return 0;
    }
    updateEffects(state, dt);
    state.elapsed += dt;
    state.levelElapsed += dt;
    if (dx !== 0 || dy !== 0) {
      state.mousePath = [];
      state.clickTarget = null;
    }
    if (dx === 0 && dy === 0 && !state.player.moving) {
      const mouse = mouseDirection(state);
      dx = mouse.dx;
      dy = mouse.dy;
    }

    let events = 0;
    let arrived = false;
    const moved = updatePlayer(state.player, state.maze, dt, dx, dy, (x, y) => {
      arrived = true;
      events |= afterArrival(state, x, y);
    });
    if (moved > 0) state.light = Math.max(0, state.light - LIGHT.shrinkPerSecond * dt);
    if (state.mode !== 'playing') return events;

    for (const mote of state.motes) updateMote(mote, state.maze, dt);
    if (state.invulnerable <= 0) {
      for (const mote of state.motes) {
        const hit = Math.hypot(state.player.visualX - mote.visualX, state.player.visualY - mote.visualY) < PLAYER.hitDistance;
        if (hit) {
          events |= hitPlayer(state);
          break;
        }
      }
    }
    markSeen(state);
    if (arrived && state.mousePath.length === 0) state.clickTarget = null;
    return events;
  }

  function clickCell(cell) {
    if (state.mode !== 'playing') return false;
    const from = state.player.moving ? { x: state.player.toX, y: state.player.toY } : { x: state.player.x, y: state.player.y };
    const path = findPath(state.maze, from, cell);
    if (path === null || path.length === 0) return false;
    state.mousePath = path;
    state.clickTarget = { x: cell.x, y: cell.y };
    return true;
  }

  function advance() {
    if (state.mode !== 'clear') return null;
    if (state.level < LEVELS.length) {
      loadLevel(state, state.level + 1);
      return 'level';
    }
    state.mode = 'summary';
    return 'summary';
  }

  function summary() {
    return {
      time: state.elapsed,
      steps: state.steps,
      levels: state.levelsCleared,
      rank: rankForTime(state.elapsed),
    };
  }

  startNewRun();
  return { state, startNewRun, startAtLevel, step, clickCell, advance, summary };
}

/** Fixed-step convenience used by shot mode and tests. */
export function tick(game, dx, dy) {
  return game.step(STEP, dx, dy);
}

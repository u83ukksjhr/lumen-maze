// Deterministic screenshot scenes. No wall clock, requestAnimationFrame or Math.random is used:
// each scene starts from a seeded level, advances the real game by a fixed number of ticks with a
// small BFS autopilot, and returns the screen to paint once.

import { STEP } from './config.js';
import { directionBetween, findPathToNearest, sameCell } from './pathfind.js';
import { SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './render.js';

function currentCell(state) {
  return state.player.moving
    ? { x: state.player.toX, y: state.player.toY }
    : { x: state.player.x, y: state.player.y };
}

function adjacent(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

function createPilot(game, afterPrisms = 'exit', keepLast = null) {
  let path = [];

  function choosePath() {
    const state = game.state;
    let remaining = state.prisms.filter((prism) => !prism.taken);
    if (keepLast !== null && remaining.length > 1) {
      remaining = remaining.filter((prism) => prism.x !== keepLast.x || prism.y !== keepLast.y);
    }
    if (remaining.length === 0 && afterPrisms !== 'exit') return false;
    const targets = remaining.length > 0 ? remaining : [state.maze.exit];
    const result = findPathToNearest(state.maze, currentCell(state), targets);
    if (result === null) return false;
    path = result.path;
    return path.length > 0;
  }

  function tick() {
    const state = game.state;
    if (state.mode !== 'playing') return false;
    if (state.player.moving) {
      game.step(STEP, 0, 0);
      return true;
    }
    const here = currentCell(state);
    while (path.length > 0 && sameCell(path[0], here)) path.shift();
    if (path.length > 0 && !adjacent(path[0], here)) path = [];
    if (path.length === 0 && !choosePath()) {
      game.step(STEP, 0, 0);
      return false;
    }
    const direction = directionBetween(here, path[0]);
    game.step(STEP, direction.dx, direction.dy);
    return true;
  }

  return {
    tick,
    get pathLength() { return path.length; },
  };
}

function runTicks(game, pilot, ticks) {
  for (let tick = 0; tick < ticks; tick += 1) {
    if (!pilot.tick() && game.state.mode !== 'playing') break;
  }
}

function runToClear(game, maxTicks) {
  const pilot = createPilot(game, 'exit');
  for (let tick = 0; tick < maxTicks && game.state.mode === 'playing'; tick += 1) pilot.tick();
  return game.state.mode === 'clear';
}

function playScene(game) {
  game.startAtLevel(3, { elapsed: 126.4, steps: 413, levelsCleared: 2 });
  const pilot = createPilot(game, 'none');
  runTicks(game, pilot, 950);
  return { screen: SCREEN_PLAY, titleTime: 0, uiTime: game.state.clock };
}

function endScene(game) {
  game.startAtLevel(4, { elapsed: 221.7, steps: 806, levelsCleared: 3 });
  let keepLast = game.state.prisms[0];
  let closest = Infinity;
  for (const prism of game.state.prisms) {
    const distance = Math.abs(prism.x - game.state.maze.exit.x) + Math.abs(prism.y - game.state.maze.exit.y);
    if (distance < closest) {
      closest = distance;
      keepLast = prism;
    }
  }
  const pilot = createPilot(game, 'exit', keepLast);
  const guard = 30000;
  let ticks = 0;
  while (game.state.prisms.some((prism) => !prism.taken) && ticks < guard && game.state.mode === 'playing') {
    pilot.tick();
    ticks += 1;
  }
  while (ticks < guard && game.state.mode === 'playing') {
    const player = game.state.player;
    const distance = Math.abs(player.x - game.state.maze.exit.x) + Math.abs(player.y - game.state.maze.exit.y);
    if (!player.moving && distance <= 2) break;
    pilot.tick();
    ticks += 1;
  }
  for (let index = 0; index < 18; index += 1) game.step(STEP, 0, 0);
  return { screen: SCREEN_PLAY, titleTime: 0, uiTime: game.state.clock };
}

function summaryScene(game) {
  game.startNewRun();
  for (let level = 1; level <= 6; level += 1) {
    if (!runToClear(game, 60000)) break;
    const result = game.advance();
    if (result === 'summary') break;
  }
  return { screen: game.state.mode === 'summary' ? SCREEN_SUMMARY : SCREEN_PLAY, titleTime: 0, uiTime: 6.4 };
}

export function stageShot(name, game) {
  if (name === 'start') return { screen: SCREEN_TITLE, titleTime: 2.85, uiTime: 2.85 };
  if (name === 'play') return playScene(game);
  if (name === 'end') return endScene(game);
  if (name === 'summary') return summaryScene(game);
  return playScene(game);
}

export { createPilot, runTicks };

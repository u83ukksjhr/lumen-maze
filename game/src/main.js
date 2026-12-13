// Bootstrap, fixed-step loop and screen flow: title -> six levels -> run summary. Shot mode stages
// a deterministic scene, paints exactly one frame, and sets window.__shotReady for the capture.

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame, EVENT_HIT, EVENT_OPEN, EVENT_PRISM, EVENT_WIN } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : shot ? 1 : ((Date.now() ^ (performance.now() * 1000)) >>> 0);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas, seed);
const game = createGame(seed);
const audio = createAudio();

function announce(message) {
  status.textContent = message;
}

function announceRun(message) {
  announce(`${message} Level ${game.state.level}. Prisms ${game.state.collected} of ${game.state.prisms.length}.`);
}

if (shot) {
  const scene = stageShot(shot, game);
  renderer.draw(game, scene.screen, {
    titleTime: scene.titleTime,
    uiTime: scene.uiTime,
    muted: false,
  });
  window.__shotReady = true;
} else {
  const input = createInput(canvas, audio.unlock);
  let screen = SCREEN_TITLE;
  let paused = false;
  let titleTime = 0;
  let uiTime = 0;
  let accumulator = 0;
  let last = performance.now();
  let lastSteps = 0;

  announce('Lumen Run. Collect every prism, then reach the green exit. Press Enter to begin.');

  function startRun() {
    game.startNewRun();
    screen = SCREEN_PLAY;
    paused = false;
    accumulator = 0;
    lastSteps = 0;
    audio.start();
    announceRun('Run started.');
  }

  function handleEvents(events) {
    if (events & EVENT_PRISM) {
      audio.pickup();
      announceRun('Prism collected.');
    }
    if (events & EVENT_OPEN) {
      audio.open();
      announceRun('All prisms collected. The exit is open.');
    }
    if (events & EVENT_HIT) {
      audio.hit();
      announce('Mote hit. Light lost. Returned to the last junction.');
    }
    if (events & EVENT_WIN) {
      audio.win();
      const final = game.state.level === 6;
      announce(`Level ${game.state.level} cleared.${final ? ' Press Enter for the run summary.' : ' Press Enter for the next level.'}`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }

    if (click && screen === SCREEN_PLAY && !paused && game.state.mode === 'playing') {
      const cell = renderer.screenToCell(click.x, click.y, game.state);
      if (cell && game.clickCell(cell)) audio.click();
    }

    if (screen === SCREEN_TITLE && ((actions & ACTION_CONFIRM) || click)) {
      startRun();
      return;
    }
    if (screen === SCREEN_SUMMARY && ((actions & ACTION_CONFIRM) || click)) {
      startRun();
      return;
    }
    if (screen !== SCREEN_PLAY) return;

    if (paused) {
      if ((actions & (ACTION_CONFIRM | ACTION_PAUSE)) || click) {
        paused = false;
        accumulator = 0;
        announceRun('Resumed.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      paused = true;
      input.clearHeld();
      announce('Paused. Press P or Enter to resume.');
      return;
    }
    if (game.state.mode === 'clear' && ((actions & ACTION_CONFIRM) || click)) {
      const result = game.advance();
      if (result === 'summary') {
        screen = SCREEN_SUMMARY;
        uiTime = 0;
        const summary = game.summary();
        announce(`Run complete. Time ${summary.time.toFixed(1)} seconds. Steps ${summary.steps}. Rank ${summary.rank}. Press Enter to run again.`);
      } else if (result === 'level') {
        accumulator = 0;
        lastSteps = 0;
        audio.start();
        announceRun('Next level.');
      }
    }
  }

  function stepGame() {
    const direction = game.state.mode === 'playing' ? input.direction() : { dx: 0, dy: 0 };
    const events = game.step(STEP, direction.dx, direction.dy);
    handleEvents(events);
    if (game.state.steps !== lastSteps) {
      lastSteps = game.state.steps;
      if (lastSteps % 5 === 0) audio.step();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();

    if (screen === SCREEN_TITLE || screen === SCREEN_SUMMARY) {
      accumulator += delta;
      while (accumulator >= STEP) {
        titleTime += STEP;
        uiTime += STEP;
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY && !paused) {
      accumulator += delta;
      let guard = 0;
      while (accumulator >= STEP && guard < 8) {
        stepGame();
        accumulator -= STEP;
        guard += 1;
      }
    } else {
      accumulator = 0;
    }

    renderer.draw(game, screen, { titleTime, uiTime, muted: audio.muted, paused });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && game.state.mode === 'playing' && !paused) {
      paused = true;
      input.clearHeld();
      announce('Paused because the tab is hidden.');
    }
  });

  requestAnimationFrame(frame);
}

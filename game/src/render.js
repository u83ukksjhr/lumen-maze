// Canvas drawing: the camera-following maze, the lantern's radial mask, prisms, hazards, exit door,
// particles, title screen, clear panel and run summary. Walls are only composited inside the
// lantern mask, so the world outside the light genuinely stays dark.

import { COLORS, FIELD, FONT, RANKS, VIEW, rankForTime } from './config.js';
import { cellIndex, degree } from './maze.js';
import { lightRadius } from './game.js';
import { createRandom } from './random.js';
import { drawHud, drawMinimap, formatTime } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SUMMARY = 'summary';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function text(ctx, value, x, y, size, color, font = FONT.sans, align = 'center') {
  ctx.font = `${size >= 30 ? 800 : 600} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function diamondPath(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size, y);
  ctx.closePath();
}

function drawPrism(ctx, x, y, pulse, phase) {
  const breathe = 0.85 + Math.sin(pulse * 3.4 + phase) * 0.15;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = COLORS.cyan;
  diamondPath(ctx, 0, 0, 16 * breathe);
  ctx.fill();
  ctx.globalAlpha = 1;
  diamondPath(ctx, 0, 0, 10.5 * breathe);
  ctx.fillStyle = 'rgba(20, 88, 108, 0.78)';
  ctx.fill();
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -9 * breathe);
  ctx.lineTo(0, 9 * breathe);
  ctx.moveTo(-9 * breathe, 0);
  ctx.lineTo(9 * breathe, 0);
  ctx.strokeStyle = 'rgba(217, 251, 255, 0.75)';
  ctx.lineWidth = 1;
  ctx.stroke();
  diamondPath(ctx, 0, 0, 3.2);
  ctx.fillStyle = COLORS.cyanHot;
  ctx.fill();
  ctx.restore();
}

function drawMote(ctx, mote, clock) {
  const x = mote.visualX * VIEW.cell;
  const y = mote.visualY * VIEW.cell;
  const pulse = 0.5 + Math.sin(clock * 6 + mote.x) * 0.5;
  ctx.save();
  ctx.globalAlpha = 0.13 + pulse * 0.08;
  ctx.fillStyle = COLORS.mote;
  ctx.beginPath();
  ctx.arc(x, y, 17 + pulse * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.mote;
  ctx.beginPath();
  ctx.arc(x, y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd0dc';
  ctx.beginPath();
  ctx.arc(x - 2, y - 2, 3, 0, Math.PI * 2);
  ctx.fill();
  const dirX = mote.toX - mote.fromX;
  const dirY = mote.toY - mote.fromY;
  ctx.fillStyle = 'rgba(255, 93, 145, 0.4)';
  for (let tail = 1; tail <= 2; tail += 1) {
    ctx.beginPath();
    ctx.arc(x - dirX * tail * 7, y - dirY * tail * 7, 4.5 - tail, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawExit(ctx, state, cellSize) {
  const maze = state.maze;
  const cx = (maze.exit.x + 0.5) * cellSize;
  const cy = (maze.exit.y + 0.5) * cellSize;
  const doorX = (maze.exit.x + 1) * cellSize;
  const color = state.exitOpen ? COLORS.green : COLORS.red;
  ctx.save();
  ctx.globalAlpha = state.exitOpen ? 0.16 : 0.1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, cellSize * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#071019';
  ctx.fillRect(doorX - 7, cy - cellSize * 0.42, 14, cellSize * 0.84);
  ctx.strokeStyle = color;
  ctx.lineWidth = state.exitOpen ? 3.4 : 2.6;
  ctx.strokeRect(doorX - 6, cy - cellSize * 0.38, 12, cellSize * 0.76);
  if (state.exitOpen) {
    const pulse = (Math.sin(state.clock * 5) + 1) * 0.5;
    ctx.fillStyle = 'rgba(88, 241, 155, 0.45)';
    ctx.fillRect(doorX - 10, cy - cellSize * 0.38, 8, cellSize * 0.76);
    ctx.strokeStyle = `rgba(88, 241, 155, ${0.6 - pulse * 0.35})`;
    ctx.lineWidth = 2;
    for (let ring = 0; ring < 2; ring += 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, cellSize * (0.45 + ring * 0.32 + pulse * 0.28), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(doorX - 13, cy - 6, 26, 4);
    ctx.beginPath();
    ctx.arc(doorX, cy - 9, 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff9aa8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawWorld(layer, state, camera) {
  const { cell } = camera;
  const maze = state.maze;
  const x0 = Math.max(0, Math.floor(camera.camX / cell) - 1);
  const y0 = Math.max(0, Math.floor(camera.camY / cell) - 1);
  const x1 = Math.min(maze.cols, Math.ceil((camera.camX + camera.vw) / cell) + 1);
  const y1 = Math.min(maze.rows, Math.ceil((camera.camY + camera.vh) / cell) + 1);

  layer.fillStyle = COLORS.floor;
  layer.fillRect(x0 * cell, y0 * cell, (x1 - x0) * cell, (y1 - y0) * cell);
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const hash = (x * 73856093 ^ y * 19349663) >>> 0;
      if (hash % 5 === 0) {
        layer.fillStyle = (x + y) % 2 === 0 ? '#132535' : '#0d1c29';
        layer.fillRect(x * cell + 7 + (hash % 27), y * cell + 8 + (hash % 23), 1.5, 1.5);
      }
    }
  }

  layer.beginPath();
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const current = maze.cells[cellIndex(maze, x, y)];
      const left = x * cell;
      const top = y * cell;
      if (current.n) { layer.moveTo(left, top); layer.lineTo(left + cell, top); }
      if (current.w) { layer.moveTo(left, top); layer.lineTo(left, top + cell); }
      if (x === maze.cols - 1 && current.e) { layer.moveTo(left + cell, top); layer.lineTo(left + cell, top + cell); }
      if (y === maze.rows - 1 && current.s) { layer.moveTo(left, top + cell); layer.lineTo(left + cell, top + cell); }
    }
  }
  layer.lineCap = 'square';
  layer.lineJoin = 'miter';
  layer.strokeStyle = '#172735';
  layer.lineWidth = 7;
  layer.stroke();
  layer.strokeStyle = COLORS.wall;
  layer.lineWidth = 3.6;
  layer.stroke();
  layer.strokeStyle = 'rgba(91, 120, 144, 0.28)';
  layer.lineWidth = 1;
  layer.stroke();
  layer.strokeStyle = COLORS.wallEdge;
  layer.lineWidth = 5;
  layer.strokeRect(2, 2, maze.cols * cell - 4, maze.rows * cell - 4);

  if (degree(maze, state.lastJunction.x, state.lastJunction.y) >= 3) {
    layer.beginPath();
    layer.arc((state.lastJunction.x + 0.5) * cell, (state.lastJunction.y + 0.5) * cell, cell * 0.23, 0, Math.PI * 2);
    layer.strokeStyle = 'rgba(255, 180, 79, 0.55)';
    layer.lineWidth = 1.4;
    layer.stroke();
  }

  drawExit(layer, state, cell);
  const radius = lightRadius(state) + 2;
  for (let index = 0; index < state.prisms.length; index += 1) {
    const prism = state.prisms[index];
    if (prism.taken) continue;
    if (Math.hypot(prism.x + 0.5 - state.player.visualX, prism.y + 0.5 - state.player.visualY) > radius) continue;
    drawPrism(layer, (prism.x + 0.5) * cell, (prism.y + 0.5) * cell, state.clock, index * 1.7);
  }
  for (const mote of state.motes) drawMote(layer, mote, state.clock);
}

function drawParticles(ctx, state, camera) {
  for (const particle of state.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(
      camera.vx + particle.x * camera.cell - camera.camX,
      camera.vy + particle.y * camera.cell - camera.camY,
      particle.size * (0.5 + alpha * 0.5),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSpark(ctx, x, y, state) {
  const pulse = 0.5 + Math.sin(state.clock * 5.5) * 0.5;
  const blink = state.invulnerable > 0 ? 0.55 + 0.45 * Math.sin(state.clock * 28) : 1;
  ctx.save();
  ctx.globalAlpha = blink;
  const halo = ctx.createRadialGradient(x, y, 0, x, y, 34 + pulse * 6);
  halo.addColorStop(0, 'rgba(255, 239, 188, 0.72)');
  halo.addColorStop(0.25, 'rgba(255, 180, 79, 0.32)');
  halo.addColorStop(1, 'rgba(255, 180, 79, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 227, 166, 0.55)';
  ctx.lineWidth = 1;
  for (let ray = 0; ray < 8; ray += 1) {
    const angle = (ray / 8) * Math.PI * 2 + state.clock * 0.15;
    const inner = 9 + pulse * 2;
    const outer = 16 + pulse * 5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
    ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.amberHot;
  ctx.beginPath();
  ctx.arc(x, y, 7.5 + pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffdf2';
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawClearPanel(ctx, state) {
  const final = state.level === 6;
  ctx.fillStyle = 'rgba(8, 13, 19, 0.8)';
  ctx.fillRect(328, 192, 624, 326);
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 2;
  ctx.strokeRect(329, 193, 622, 324);
  text(ctx, final ? 'THE LABYRINTH YIELDS' : `LEVEL ${String(state.level).padStart(2, '0')} CLEARED`, 640, 252, 40, COLORS.amberHot, FONT.sans);
  text(ctx, `TIME ${formatTime(state.levelElapsed)}     STEPS ${String(state.levelSteps).padStart(3, '0')}`, 640, 316, 22, COLORS.text, FONT.mono);
  text(ctx, `${state.collected} / ${state.prisms.length} PRISMS`, 640, 354, 18, COLORS.cyan, FONT.mono);
  const pulse = 0.55 + Math.sin(state.clock * 4) * 0.45;
  ctx.globalAlpha = pulse;
  text(ctx, final ? 'Press Enter for the run summary' : 'Press Enter to descend', 640, 444, 22, COLORS.amber, FONT.sans);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 10, 15, 0.68)';
  ctx.fillRect(0, VIEW.hudHeight, FIELD.width, FIELD.height - VIEW.hudHeight);
  text(ctx, 'PAUSED', 640, 342, 58, COLORS.text);
  text(ctx, 'Press P or Enter to return to the dark', 640, 406, 20, COLORS.muted, FONT.sans);
}

export function createRenderer(canvas, seed = 1) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const layer = document.createElement('canvas');
  layer.width = FIELD.width;
  layer.height = FIELD.height;
  const lightCtx = layer.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, dpr: 1 };
  let camera = null;
  const motesRandom = createRandom((Number(seed) ^ 0x51ed270b) >>> 0);
  const titleMotes = Array.from({ length: 58 }, () => ({
    x: motesRandom() * FIELD.width,
    y: motesRandom() * FIELD.height,
    vx: (motesRandom() - 0.5) * 10,
    vy: 3 + motesRandom() * 9,
    size: 0.7 + motesRandom() * 2.4,
    phase: motesRandom() * Math.PI * 2,
    color: motesRandom() < 0.18 ? COLORS.cyan : motesRandom() < 0.55 ? COLORS.amber : '#7290a4',
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    view.dpr = dpr;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function begin() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.x, view.dpr * view.y);
    ctx.textBaseline = 'alphabetic';
  }

  function computeCamera(state) {
    const cell = VIEW.cell;
    const mazeW = state.maze.cols * cell;
    const mazeH = state.maze.rows * cell;
    const vw = FIELD.width;
    const vh = FIELD.height - VIEW.hudHeight;
    const px = state.player.visualX * cell;
    const py = state.player.visualY * cell;
    let camX = mazeW <= vw ? (mazeW - vw) / 2 : clamp(px - vw / 2, 0, mazeW - vw);
    let camY = mazeH <= vh ? (mazeH - vh) / 2 : clamp(py - vh / 2, 0, mazeH - vh);
    const shake = state.shake > 0 ? Math.sin(state.clock * 88) * state.shake * 13 : 0;
    camX += shake;
    camY -= shake * 0.35;
    return {
      cell,
      vx: 0,
      vy: VIEW.hudHeight,
      vw,
      vh,
      camX,
      camY,
      playerScreenX: px - camX,
      playerScreenY: VIEW.hudHeight + py - camY,
    };
  }

  function drawRemembered(ctx, state, camera) {
  // The corridors the player has already walked, drawn faintly under the lantern: the maze reads as
  // a whole in a screenshot, and in play it rewards memory over trial and error.
  const { cell } = camera;
  const maze = state.maze;
  const x0 = Math.max(0, Math.floor(camera.camX / cell) - 1);
  const y0 = Math.max(0, Math.floor(camera.camY / cell) - 1);
  const x1 = Math.min(maze.cols, Math.ceil((camera.camX + camera.vw) / cell) + 1);
  const y1 = Math.min(maze.rows, Math.ceil((camera.camY + camera.vh) / cell) + 1);
  const known = (x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows && state.visited[cellIndex(maze, x, y)] === 1;

  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      if (!known(x, y)) continue;
      ctx.fillStyle = 'rgba(23, 43, 60, 0.55)';
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  ctx.beginPath();
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      if (!known(x, y)) continue;
      const current = maze.cells[cellIndex(maze, x, y)];
      const left = x * cell;
      const top = y * cell;
      if (current.n) { ctx.moveTo(left, top); ctx.lineTo(left + cell, top); }
      if (current.w) { ctx.moveTo(left, top); ctx.lineTo(left, top + cell); }
      if (x === maze.cols - 1 && current.e) { ctx.moveTo(left + cell, top); ctx.lineTo(left + cell, top + cell); }
      if (y === maze.rows - 1 && current.s) { ctx.moveTo(left, top + cell); ctx.lineTo(left + cell, top + cell); }
    }
  }
  ctx.lineCap = 'square';
  ctx.strokeStyle = 'rgba(118, 148, 168, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawGame(state, muted, paused) {
    camera = computeCamera(state);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, VIEW.hudHeight, FIELD.width, FIELD.height - VIEW.hudHeight);
    ctx.clip();
    ctx.translate(camera.vx - camera.camX, camera.vy - camera.camY);
    drawRemembered(ctx, state, camera);
    ctx.restore();

    lightCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    lightCtx.save();
    lightCtx.beginPath();
    lightCtx.rect(camera.vx, camera.vy, camera.vw, camera.vh);
    lightCtx.clip();
    lightCtx.translate(camera.vx - camera.camX, camera.vy - camera.camY);
    drawWorld(lightCtx, state, camera);
    lightCtx.restore();

    const radius = lightRadius(state) * camera.cell + 8;
    const px = camera.playerScreenX;
    const py = camera.playerScreenY;
    const mask = lightCtx.createRadialGradient(px, py, 0, px, py, radius);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.54, 'rgba(0,0,0,1)');
    mask.addColorStop(0.78, 'rgba(0,0,0,0.7)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.save();
    lightCtx.globalCompositeOperation = 'destination-in';
    lightCtx.fillStyle = mask;
    lightCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    lightCtx.restore();
    ctx.drawImage(layer, 0, 0);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, VIEW.hudHeight, FIELD.width, FIELD.height - VIEW.hudHeight);
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    const halo = ctx.createRadialGradient(px, py, 0, px, py, radius * 1.28);
    halo.addColorStop(0, 'rgba(255, 184, 88, 0.12)');
    halo.addColorStop(0.58, 'rgba(255, 160, 55, 0.045)');
    halo.addColorStop(1, 'rgba(255, 140, 30, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, VIEW.hudHeight, FIELD.width, FIELD.height - VIEW.hudHeight);
    ctx.restore();

    if (state.clickTarget) {
      const tx = camera.vx + (state.clickTarget.x + 0.5) * camera.cell - camera.camX;
      const ty = camera.vy + (state.clickTarget.y + 0.5) * camera.cell - camera.camY;
      ctx.beginPath();
      ctx.arc(tx, ty, camera.cell * 0.28 + Math.sin(state.clock * 5) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(84, 230, 255, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    drawParticles(ctx, state, camera);
    drawSpark(ctx, px, py, state);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 236, 189, ${state.flash * 0.2})`;
      ctx.fillRect(0, VIEW.hudHeight, FIELD.width, FIELD.height - VIEW.hudHeight);
    }
    drawHud(ctx, state, muted);
    drawMinimap(ctx, state);
    if (state.mode === 'clear') drawClearPanel(ctx, state);
    if (paused) drawPaused(ctx);
  }

  function drawDriftingMotes(time, dim) {
    for (const mote of titleMotes) {
      const x = ((mote.x + mote.vx * time) % FIELD.width + FIELD.width) % FIELD.width;
      const y = ((mote.y + mote.vy * time) % FIELD.height + FIELD.height) % FIELD.height;
      const alpha = (dim ? 0.08 : 0.22) + (Math.sin(time * 0.8 + mote.phase) + 1) * (dim ? 0.04 : 0.12);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = mote.color;
      ctx.beginPath();
      ctx.arc(x, y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(time, muted) {
    begin();
    const halo = ctx.createRadialGradient(640, 245, 20, 640, 245, 430);
    halo.addColorStop(0, 'rgba(255, 176, 72, 0.16)');
    halo.addColorStop(0.5, 'rgba(255, 150, 42, 0.055)');
    halo.addColorStop(1, 'rgba(255, 130, 24, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawDriftingMotes(time, false);

    const pulse = 0.5 + Math.sin(time * 2.4) * 0.5;
    ctx.beginPath();
    ctx.arc(640, 145, 28 + pulse * 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(84, 230, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    diamondPath(ctx, 640, 145, 13 + pulse * 2);
    ctx.fillStyle = COLORS.cyan;
    ctx.fill();
    ctx.fillStyle = '#effdff';
    ctx.beginPath();
    ctx.arc(640, 145, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textBaseline = 'middle';
    ctx.font = `900 106px ${FONT.sans}`;
    const lumenWidth = ctx.measureText('LUMEN').width;
    const runWidth = ctx.measureText('RUN').width;
    const gap = 24;
    const start = (FIELD.width - lumenWidth - runWidth - gap) / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f1f8fb';
    ctx.fillText('LUMEN', start, 294);
    ctx.fillStyle = COLORS.amber;
    ctx.fillText('RUN', start + lumenWidth + gap, 294);
    ctx.fillStyle = COLORS.panelEdge;
    ctx.fillRect(start + 6, 360, lumenWidth + runWidth + gap - 12, 2);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(start + lumenWidth * 0.58, 359, 96, 4);

    text(ctx, 'Collect every prism, then reach the green door.', 640, 405, 24, COLORS.text, FONT.sans);
    text(ctx, 'ARROWS / WASD  ·  CLICK TO WALK  ·  M MUTE', 640, 445, 13, COLORS.muted, FONT.mono);
    ctx.globalAlpha = 0.5 + pulse * 0.5;
    text(ctx, 'PRESS ENTER TO BEGIN', 640, 534, 24, COLORS.amber, FONT.mono);
    ctx.globalAlpha = 1;
    text(ctx, muted ? 'SOUND OFF' : 'SOUND ON', 640, 668, 11, COLORS.muted, FONT.mono);
  }

  function drawSummary(state, time) {
    begin();
    const halo = ctx.createRadialGradient(640, 290, 20, 640, 290, 520);
    halo.addColorStop(0, 'rgba(84, 230, 255, 0.1)');
    halo.addColorStop(0.55, 'rgba(255, 180, 79, 0.04)');
    halo.addColorStop(1, 'rgba(10, 14, 20, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawDriftingMotes(time, true);
    const summary = state.summary ? state.summary() : { time: state.elapsed, steps: state.steps, levels: state.levelsCleared, rank: rankForTime(state.elapsed) };
    const rankColors = { Lumen: COLORS.cyan, Beacon: COLORS.amber, Ember: '#ff8b63', Spark: COLORS.muted };
    text(ctx, 'LUMEN RUN', 640, 84, 18, COLORS.amber, FONT.mono);
    text(ctx, 'RUN COMPLETE', 640, 138, 44, COLORS.text);
    ctx.fillStyle = COLORS.panelEdge;
    ctx.fillRect(430, 172, 420, 1);
    text(ctx, 'RANK', 640, 206, 12, COLORS.muted, FONT.mono);
    text(ctx, summary.rank.toUpperCase(), 640, 286, 92, rankColors[summary.rank] ?? COLORS.cyan);

    const stats = [
      ['TOTAL TIME', formatTime(summary.time)],
      ['TOTAL STEPS', String(summary.steps).padStart(4, '0')],
      ['LEVELS', `${summary.levels} / 6`],
    ];
    stats.forEach(([name, value], index) => {
      const x = 360 + index * 280;
      text(ctx, name, x, 390, 12, COLORS.muted, FONT.mono);
      text(ctx, value, x, 430, 28, COLORS.text, FONT.mono);
    });

    const rankNames = RANKS.map((rank) => rank.name);
    const current = rankNames.indexOf(summary.rank);
    rankNames.forEach((name, index) => {
      const x = 430 + index * 140;
      text(ctx, name, x, 510, 14, index === current ? rankColors[name] : '#536a7a', FONT.mono);
      if (index === current) {
        ctx.fillStyle = rankColors[name];
        ctx.fillRect(x - 22, 526, 44, 2);
      }
    });
    const pulse = 0.55 + Math.sin(time * 3.2) * 0.45;
    ctx.globalAlpha = pulse;
    text(ctx, 'Press Enter to run again', 640, 610, 22, COLORS.amber, FONT.sans);
    ctx.globalAlpha = 1;
    text(ctx, 'M  sound', 640, 675, 11, COLORS.muted, FONT.mono);
  }

  function draw(game, screen, options = {}) {
    const state = game.state;
    if (screen === SCREEN_TITLE) drawTitle(options.titleTime ?? 0, Boolean(options.muted));
    else if (screen === SCREEN_SUMMARY) drawSummary(state, options.uiTime ?? 4);
    else drawGame(state, Boolean(options.muted), Boolean(options.paused));
  }

  function screenToCell(clientX, clientY, state) {
    if (camera === null) return null;
    const rect = canvas.getBoundingClientRect();
    const logicalX = (clientX - rect.left - view.x) / view.scale;
    const logicalY = (clientY - rect.top - view.y) / view.scale;
    if (logicalY < camera.vy) return null;
    const x = Math.floor((logicalX - camera.vx + camera.camX) / camera.cell);
    const y = Math.floor((logicalY - camera.vy + camera.camY) / camera.cell);
    if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) return null;
    return { x, y };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize, screenToCell };
}

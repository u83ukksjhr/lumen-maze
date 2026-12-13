// HUD and memory map. Everything here uses large monospaced figures so the scene still reads when
// the screenshot is scaled down: level, prism count, timer, steps and the lantern meter.

import { COLORS, FIELD, FONT, VIEW } from './config.js';
import { cellIndex } from './maze.js';

export function formatTime(seconds) {
  const tenths = Math.floor(Math.max(0, seconds) * 10);
  const minutes = Math.floor(tenths / 600);
  const wholeSeconds = Math.floor(tenths / 10) % 60;
  return `${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}.${tenths % 10}`;
}

function label(ctx, text, x, y, color = COLORS.muted) {
  ctx.font = `600 11px ${FONT.mono}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function figure(ctx, text, x, y, color = COLORS.text, size = 34) {
  ctx.font = `700 ${size}px ${FONT.mono}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function diamond(ctx, x, y, size, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawHud(ctx, state, muted) {
  const width = FIELD.width;
  ctx.fillStyle = 'rgba(8, 13, 19, 0.94)';
  ctx.fillRect(0, 0, width, VIEW.hudHeight);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, VIEW.hudHeight - 1, width, 1);

  label(ctx, 'LUMEN RUN', 28, 18, COLORS.amber);
  label(ctx, 'LEVEL', 28, 40);
  figure(ctx, String(state.level).padStart(2, '0'), 28, 82, COLORS.amberHot, 36);

  label(ctx, 'PRISMS', 214, 40, COLORS.cyan);
  diamond(ctx, 205, 34, 5, COLORS.cyan);
  figure(ctx, `${String(state.collected).padStart(2, '0')} / ${String(state.prisms.length).padStart(2, '0')}`, 214, 82, COLORS.cyanHot, 32);

  label(ctx, 'RUN TIME', 424, 40);
  figure(ctx, formatTime(state.elapsed), 424, 82, COLORS.text, 32);

  label(ctx, 'STEPS', 660, 40);
  figure(ctx, String(state.steps).padStart(4, '0'), 660, 82, COLORS.text, 32);

  const barX = 842;
  const barY = 52;
  const barW = 330;
  const barH = 18;
  label(ctx, 'LANTERN', barX, 40, COLORS.amber);
  ctx.font = `700 12px ${FONT.mono}`;
  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(state.light * 100)}%`, barX + barW, 40);
  ctx.fillStyle = '#142230';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = state.light < 0.22 ? COLORS.red : COLORS.amber;
  ctx.fillRect(barX + 2, barY + 2, Math.max(0, (barW - 4) * state.light), barH - 4);
  ctx.fillStyle = 'rgba(8, 13, 19, 0.5)';
  for (let tick = 1; tick < 10; tick += 1) ctx.fillRect(barX + (barW / 10) * tick, barY + 2, 1, barH - 4);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);

  label(ctx, 'ARROWS / WASD   MOVE     CLICK   WALK     M   SOUND', 28, 99, '#5f7788');
  ctx.font = `700 11px ${FONT.mono}`;
  ctx.fillStyle = muted ? COLORS.muted : COLORS.amber;
  ctx.textAlign = 'right';
  ctx.fillText(muted ? 'M  OFF' : 'M  ON', width - 28, 40);
}

export function drawMinimap(ctx, state) {
  const size = VIEW.minimap;
  const margin = VIEW.minimapMargin;
  const panelX = FIELD.width - margin - size;
  const panelY = FIELD.height - margin - size - 30;
  const mapPad = 10;
  const mapSize = size - mapPad * 2;
  const mapX = panelX + mapPad;
  const mapY = panelY + 32;
  const maze = state.maze;
  const cellSize = mapSize / Math.max(maze.cols, maze.rows);
  const offsetX = mapX + (mapSize - maze.cols * cellSize) / 2;
  const offsetY = mapY + (mapSize - maze.rows * cellSize) / 2;

  ctx.fillStyle = 'rgba(8, 13, 19, 0.93)';
  ctx.fillRect(panelX, panelY, size, size + 30);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(panelX + 1, panelY + 1, size - 2, size + 28);
  label(ctx, 'MEMORY MAP', panelX + 10, panelY + 21, COLORS.text);
  ctx.font = `700 11px ${FONT.mono}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = state.exitOpen ? COLORS.green : COLORS.red;
  ctx.fillText(state.exitOpen ? 'EXIT OPEN' : 'EXIT LOCKED', panelX + size - 10, panelY + 21);

  ctx.fillStyle = '#071019';
  ctx.fillRect(mapX, mapY, mapSize, mapSize);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX, mapY, mapSize, mapSize);
  ctx.clip();

  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!state.visited[cellIndex(maze, x, y)]) continue;
      ctx.fillStyle = COLORS.memory;
      ctx.fillRect(offsetX + x * cellSize, offsetY + y * cellSize, cellSize + 0.35, cellSize + 0.35);
    }
  }

  ctx.beginPath();
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!state.visited[cellIndex(maze, x, y)]) continue;
      const cell = maze.cells[cellIndex(maze, x, y)];
      const left = offsetX + x * cellSize;
      const top = offsetY + y * cellSize;
      if (cell.n) { ctx.moveTo(left, top); ctx.lineTo(left + cellSize, top); }
      if (cell.w) { ctx.moveTo(left, top); ctx.lineTo(left, top + cellSize); }
      if (x === maze.cols - 1 && cell.e) { ctx.moveTo(left + cellSize, top); ctx.lineTo(left + cellSize, top + cellSize); }
      if (y === maze.rows - 1 && cell.s) { ctx.moveTo(left, top + cellSize); ctx.lineTo(left + cellSize, top + cellSize); }
    }
  }
  ctx.strokeStyle = 'rgba(118, 148, 168, 0.72)';
  ctx.lineWidth = Math.max(0.65, cellSize * 0.12);
  ctx.stroke();

  for (const prism of state.prisms) {
    if (!prism.seen || prism.taken) continue;
    diamond(
      ctx,
      offsetX + (prism.x + 0.5) * cellSize,
      offsetY + (prism.y + 0.5) * cellSize,
      Math.max(2.2, cellSize * 0.28),
      COLORS.cyan,
    );
  }

  const exitX = offsetX + (maze.exit.x + 0.5) * cellSize;
  const exitY = offsetY + (maze.exit.y + 0.5) * cellSize;
  const exitSize = Math.max(4, cellSize * 0.8);
  ctx.fillStyle = state.exitOpen ? COLORS.green : COLORS.red;
  ctx.fillRect(exitX - exitSize / 2, exitY - exitSize / 2, exitSize, exitSize);
  ctx.strokeStyle = state.exitOpen ? COLORS.cyanHot : '#ff9aa8';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(exitX - exitSize / 2 - 1.5, exitY - exitSize / 2 - 1.5, exitSize + 3, exitSize + 3);
  if (state.exitOpen) {
    const pulse = 0.5 + Math.sin(state.clock * 5) * 0.5;
    ctx.beginPath();
    ctx.arc(exitX, exitY, exitSize * (1.5 + pulse * 1.2), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(88, 241, 155, ${0.35 + pulse * 0.35})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  const junctionX = offsetX + (state.lastJunction.x + 0.5) * cellSize;
  const junctionY = offsetY + (state.lastJunction.y + 0.5) * cellSize;
  ctx.beginPath();
  ctx.arc(junctionX, junctionY, Math.max(2, cellSize * 0.28), 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 180, 79, 0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const playerX = offsetX + state.player.visualX * cellSize;
  const playerY = offsetY + state.player.visualY * cellSize;
  ctx.beginPath();
  ctx.arc(playerX, playerY, Math.max(2.4, cellSize * 0.32), 0, Math.PI * 2);
  ctx.fillStyle = COLORS.amberHot;
  ctx.fill();
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(91, 120, 144, 0.65)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mapX + 0.5, mapY + 0.5, mapSize - 1, mapSize - 1);
}

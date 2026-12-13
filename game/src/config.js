// All tunables in one place. The page renders a fixed 1280x720 composition, scaled to the
// window, so gameplay never depends on the display size.

export const STEP = 1 / 60;
export const FIELD = { width: 1280, height: 720 };

export const PLAYER = {
  speed: 8,             // cells per second
  hitDistance: 0.52,    // in cells
  invulnerable: 1.35,   // seconds after a mote hit
  startGrace: 0.7,
};

export const LIGHT = {
  shrinkPerSecond: 0.026, // fraction of the meter lost while moving
  prismRefill: 0.36,
  hitCost: 0.3,
  minRadius: 2.30,        // cells, even when the meter is empty
};

export const VIEW = {
  hudHeight: 104,
  cell: 56,
  minimap: 218,
  minimapMargin: 14,
};

// Bigger, darker, more patrolled. Level 1 is the promised 11x11; level 6 is 31x31.
export const LEVELS = [
  { cols: 11, rows: 11, prisms: 5,  lightMax: 7.2, motes: 0, moteSpeed: 2.7 },
  { cols: 13, rows: 13, prisms: 6,  lightMax: 6.9, motes: 0, moteSpeed: 2.8 },
  { cols: 17, rows: 17, prisms: 8,  lightMax: 6.6, motes: 1, moteSpeed: 2.9 },
  { cols: 21, rows: 21, prisms: 10, lightMax: 6.3, motes: 2, moteSpeed: 3.1 },
  { cols: 25, rows: 25, prisms: 12, lightMax: 6.0, motes: 2, moteSpeed: 3.3 },
  { cols: 31, rows: 31, prisms: 15, lightMax: 5.7, motes: 3, moteSpeed: 3.5 },
];

export const RANKS = [
  { name: 'Lumen', max: 390 },
  { name: 'Beacon', max: 510 },
  { name: 'Ember', max: 660 },
  { name: 'Spark', max: Infinity },
];

export function rankForTime(seconds) {
  for (const rank of RANKS) if (seconds <= rank.max) return rank.name;
  return 'Spark';
}

export const COLORS = {
  backdrop: '#0a0e14',
  panel: '#0d1620',
  panelEdge: '#22394c',
  floor: '#0c141d',
  floorAlt: '#0e1822',
  wall: '#334b60',
  wallEdge: '#5b7890',
  text: '#edf6fa',
  muted: '#7f96a7',
  amber: '#ffb44f',
  amberHot: '#ffe3a6',
  cyan: '#54e6ff',
  cyanHot: '#d9fbff',
  green: '#58f19b',
  red: '#ff586f',
  mote: '#ff5d91',
  memory: '#2d5269',
  memoryWall: '#7694a8',
};

export const FONT = {
  sans: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};

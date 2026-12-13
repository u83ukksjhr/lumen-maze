// Keyboard and pointer collection. Only one cardinal direction is exposed at a time (the most
// recently pressed key wins), and one-shot actions are queued so a press between frames survives.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const DIRECTION_KEYS = {
  ArrowUp: { dx: 0, dy: -1 },
  KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 },
  KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  KeyA: { dx: -1, dy: 0 },
};
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, onActivity = null) {
  const held = [];
  let actions = 0;
  let click = null;

  function activity() {
    if (onActivity) onActivity();
  }

  window.addEventListener('keydown', (event) => {
    if (DIRECTION_KEYS[event.code]) {
      if (!event.repeat) held.push(event.code);
      event.preventDefault();
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    activity();
  });

  window.addEventListener('keyup', (event) => {
    const index = held.indexOf(event.code);
    if (index !== -1) held.splice(index, 1);
  });

  window.addEventListener('blur', () => { held.length = 0; });

  canvas.addEventListener('pointerdown', (event) => {
    click = { x: event.clientX, y: event.clientY };
    activity();
  });

  return {
    direction() {
      for (let index = held.length - 1; index >= 0; index -= 1) {
        const direction = DIRECTION_KEYS[held[index]];
        if (direction) return direction;
      }
      return { dx: 0, dy: 0 };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    clearHeld() { held.length = 0; },
  };
}

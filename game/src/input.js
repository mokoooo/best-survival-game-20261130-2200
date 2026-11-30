// Keyboard and pointer input. Held keys steer; one-shot presses (gather,
// build, eat, sleep, pause, confirm) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.
// A mouse click sets a walk target (and gathers what is under the cursor).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_CAMPFIRE = 8;
export const ACTION_SHELTER = 16;
export const ACTION_TORCH = 32;
export const ACTION_EAT = 64;
export const ACTION_SLEEP = 128;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  // Walk target in logical screen coordinates, or null.
  let clickTarget = null;
  let clickPoint = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_EAT; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyE') { if (!event.repeat) actions |= ACTION_GATHER; }
    else if (event.code === 'KeyB') { if (!event.repeat) actions |= ACTION_CAMPFIRE; }
    else if (event.code === 'KeyN') { if (!event.repeat) actions |= ACTION_SHELTER; }
    else if (event.code === 'KeyT') { if (!event.repeat) actions |= ACTION_TORCH; }
    else if (event.code === 'KeyZ') { if (!event.repeat) actions |= ACTION_SLEEP; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  window.addEventListener('blur', () => {
    left = false; right = false; up = false; down = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    clickPoint = { x, y };
    clickTarget = { x, y };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Normalised steering from held keys: {x, y} each in -1..1. */
    steer() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    hasKeys() { return left || right || up || down; },
    clearWalk() { clickTarget = null; },
    /** The click walk target in canvas pixels, or null. Consumed on read. */
    takeClickTarget() {
      const t = clickTarget;
      clickTarget = null;
      return t;
    },
    /** The last click point in canvas pixels (for gather-near-click), or null. */
    takeClickPoint() {
      const p = clickPoint;
      clickPoint = null;
      return p;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

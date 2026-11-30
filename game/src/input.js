// Keyboard and pointer input. Held keys give a movement vector; one-shot presses
// (gather, attack, eat, craft, confirm, pause) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted twice.
// A mouse click sets a walk target (and gathers a nearby node when one is clicked).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_ATTACK = 8;
export const ACTION_EAT = 16;
export const ACTION_CRAFT_FIRE = 32;
export const ACTION_CRAFT_AXE = 64;
export const ACTION_CRAFT_SHELTER = 128;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GATHER = new Set(['KeyE']);
const ATTACK = new Set(['Space']);
const EAT = new Set(['KeyF']);
const CRAFT_FIRE = new Set(['Digit1']);
const CRAFT_AXE = new Set(['Digit2']);
const CRAFT_SHELTER = new Set(['Digit3']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false };
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (GATHER.has(event.code)) {
      if (!event.repeat) actions |= ACTION_GATHER;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (CRAFT_FIRE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CRAFT_FIRE;
    } else if (CRAFT_AXE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CRAFT_AXE;
    } else if (CRAFT_SHELTER.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CRAFT_SHELTER;
    } else return;
    // Space is both confirm and attack; the loop decides which applies.
    if (ATTACK.has(event.code) && !event.repeat) actions |= ACTION_ATTACK;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Normalised movement vector from the held keys, or null when none are held. */
    moveVector() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (x === 0 && y === 0) return null;
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click in canvas pixels since the last call, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}

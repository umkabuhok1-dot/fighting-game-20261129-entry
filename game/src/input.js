// Keyboard (and click) input for two players on one keyboard.
// Player 1: W A S D to move, F light, G heavy, H special.
// Player 2: arrow keys to move, comma light, period heavy, slash special.
// Edge-triggered actions (attack / jump / confirm) are consumed once per
// press through takeActions(); held directions are read every frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_P1_LIGHT = 4;
export const ACTION_P1_HEAVY = 8;
export const ACTION_P1_SPECIAL = 16;
export const ACTION_P1_JUMP = 32;
export const ACTION_P2_LIGHT = 64;
export const ACTION_P2_HEAVY = 128;
export const ACTION_P2_SPECIAL = 256;
export const ACTION_P2_JUMP = 512;

const KEY_TO_ACTION = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  Escape: ACTION_PAUSE,
  KeyP: ACTION_PAUSE,
  KeyF: ACTION_P1_LIGHT,
  KeyG: ACTION_P1_HEAVY,
  KeyH: ACTION_P1_SPECIAL,
  KeyW: ACTION_P1_JUMP,
  Comma: ACTION_P2_LIGHT,
  Period: ACTION_P2_HEAVY,
  Slash: ACTION_P2_SPECIAL,
  ArrowUp: ACTION_P2_JUMP,
};

/** Held-direction keys, read live each frame (no edge needed). */
const HELD = new Set([
  'KeyA', 'KeyD', 'KeyS', 'KeyW',
  'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp',
]);

export function createInput(canvas) {
  const down = new Set();
  let queued = 0;
  let clicked = false;

  function onKeyDown(event) {
    if (HELD.has(event.code) || KEY_TO_ACTION[event.code] !== undefined) event.preventDefault();
    if (event.repeat) return;
    down.add(event.code);
    const action = KEY_TO_ACTION[event.code];
    if (action !== undefined) queued |= action;
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  function onPointerDown() {
    clicked = true;
    queued |= ACTION_CONFIRM;
  }
  function onBlur() {
    down.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    /** -1, 0 or 1: which way player 1 is steering this frame. */
    p1Direction() {
      const left = down.has('KeyA') ? 1 : 0;
      const right = down.has('KeyD') ? 1 : 0;
      return right - left;
    },
    /** -1, 0 or 1: which way player 2 is steering this frame. */
    p2Direction() {
      const left = down.has('ArrowLeft') ? 1 : 0;
      const right = down.has('ArrowRight') ? 1 : 0;
      return right - left;
    },
    p1Blocking() {
      return down.has('KeyS');
    },
    p2Blocking() {
      return down.has('ArrowDown');
    },
    p1Crouching() {
      return down.has('KeyS');
    },
    p2Crouching() {
      return down.has('ArrowDown');
    },
    /** Edge-triggered actions since the last call; clears the queue. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** True once after a mouse click / tap, then cleared. */
    takeClick() {
      const was = clicked;
      clicked = false;
      return was;
    },
    /** Any key held right now (used to skip the title attract quickly). */
    anyKeyDown() {
      return down.size > 0;
    },
  };
}

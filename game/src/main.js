// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, character select, fight, round end and match end.
//
// ?seed=N fixes the fight's randomness. ?shot=start|play|special|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_SELECT, PHASE_TITLE } from './world.js';
import {
  ACTION_CONFIRM, ACTION_P1_HEAVY, ACTION_P1_JUMP, ACTION_P1_LIGHT, ACTION_P1_SPECIAL,
  ACTION_P2_HEAVY, ACTION_P2_JUMP, ACTION_P2_LIGHT, ACTION_P2_SPECIAL, ACTION_PAUSE,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_SELECT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed), audio);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the tally then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    const ui = {
      p1Pick: world.p1Pick, p2Pick: world.p2Pick,
      p1Locked: world.p1Locked, p2Locked: world.p2Locked,
      winner: world.matchWinner || world.roundWinner || world.fighters[0],
      best: 0,
    };
    renderer.draw(world, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  let paused = false;
  let prevP1Dir = 0;
  let prevP2Dir = 0;
  let accumulator = 0;
  let last = performance.now();
  let matchWinnerCounted = false;

  function announce(message) {
    status.textContent = message;
  }

  function screenFor() {
    if (world.phase === PHASE_TITLE) return SCREEN_TITLE;
    if (world.phase === PHASE_SELECT) return SCREEN_SELECT;
    if (paused) return SCREEN_PAUSED;
    if (world.phase === PHASE_ROUND_END) return SCREEN_ROUND_END;
    if (world.phase === PHASE_MATCH_END) return SCREEN_OVER;
    return SCREEN_PLAY;
  }

  function uiFor() {
    return {
      p1Pick: world.p1Pick, p2Pick: world.p2Pick,
      p1Locked: world.p1Locked, p2Locked: world.p2Locked,
      winner: world.matchWinner || world.roundWinner || world.fighters[0],
      best,
    };
  }

  function handleActions(actions, clicked) {
    if (actions) audio.unlock();
    if (clicked) audio.unlock();

    if (actions & ACTION_PAUSE) {
      if (world.phase === PHASE_FIGHT || world.phase === PHASE_INTRO) {
        paused = !paused;
        announce(paused ? 'Paused.' : 'Fighting.');
      }
    }

    if (world.phase === PHASE_TITLE) {
      if (actions & ACTION_CONFIRM || clicked) {
        audio.confirm();
        world.toSelect();
        announce('Choose your fighter. Player one uses A and D, player two uses the arrow keys.');
      }
      return;
    }

    if (world.phase === PHASE_SELECT) {
      // Direction edges cycle the pick; a fresh press is one step.
      const d1 = input.p1Direction();
      if (d1 !== 0 && prevP1Dir === 0) world.selectMove(1, d1, false);
      prevP1Dir = d1;
      const d2 = input.p2Direction();
      if (d2 !== 0 && prevP2Dir === 0) world.selectMove(2, d2, false);
      prevP2Dir = d2;
      if (actions & ACTION_P1_LIGHT) world.selectMove(1, 0, true);
      if (actions & ACTION_P2_HEAVY) world.selectMove(2, 0, true);
      return;
    }

    if (world.phase === PHASE_MATCH_END) {
      if (actions & ACTION_CONFIRM || clicked) {
        if (!matchWinnerCounted && world.matchWinner) {
          best += 1;
          saveBest(best);
          matchWinnerCounted = true;
        }
        audio.confirm();
        world.toSelect();
        announce('Choose your fighter.');
      }
      return;
    }

    if (world.phase === PHASE_ROUND_END || world.phase === PHASE_INTRO) return;
    prevP1Dir = 0;
    prevP2Dir = 0;
  }

  function readControls(actions) {
    return {
      p1: {
        move: input.p1Direction(),
        block: input.p1Blocking(),
        attack: (actions & ACTION_P1_LIGHT) ? 'jab'
          : (actions & ACTION_P1_HEAVY) ? 'heavy'
          : (actions & ACTION_P1_SPECIAL) ? 'special' : null,
        jump: Boolean(actions & ACTION_P1_JUMP),
      },
      p2: {
        move: input.p2Direction(),
        block: input.p2Blocking(),
        attack: (actions & ACTION_P2_LIGHT) ? 'jab'
          : (actions & ACTION_P2_HEAVY) ? 'heavy'
          : (actions & ACTION_P2_SPECIAL) ? 'special' : null,
        jump: Boolean(actions & ACTION_P2_JUMP),
      },
    };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const clicked = input.takeClick();
    handleActions(actions, clicked);
    if (!paused) {
      const controls = readControls(actions);
      while (accumulator >= STEP) {
        if (world.phase === PHASE_MATCH_END && !matchWinnerCounted) {
          matchWinnerCounted = true;
          best += 1;
          saveBest(best);
        }
        world.step(STEP, controls);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screenFor(), uiFor());
  }

  // M mutes; leaving the tab pauses a running fight.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (world.phase === PHASE_FIGHT || world.phase === PHASE_INTRO)) {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Ashfall Clash. Press Enter or click to start. Player one: W A S D and F G H. Player two: arrow keys and comma, period, slash.');
  requestAnimationFrame(frame);
}

// Test hook: lets a screenshot/play-test script read the live match state.
window.__ashfall = { world };

if (shot) runShot(shot);
else runGame();

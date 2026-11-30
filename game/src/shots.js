// The screenshot scenes behind ?shot=start|play|special|end. Each one runs
// the real match forward from a fresh world for a fixed number of steps,
// steered by the same autopilot that drives the title attract mode, so the
// frame is what a real game looks like and the same seed always gives the
// same frame. The decisive moment of each scene (a heavy blow, a fireball
// mid-flight, a knockout) is staged by steering the real state there, then
// letting the rules run a few steps into it.
import { STEP } from './config.js';
import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE } from './render.js';

/** One autopilot step for both fighters. */
function botStep(world, dt) {
  const [f1, f2] = world.fighters;
  const a1 = world.autopilot(f1, f2);
  const a2 = world.autopilot(f2, f1);
  world.step(dt, {
    p1: { move: a1.move, block: a1.block, attack: a1.attack, jump: a1.jump },
    p2: { move: a2.move, block: a2.block, attack: a2.attack, jump: a2.jump },
  });
}

function runFor(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) botStep(world, STEP);
}

/** Walk the fighters together until they are `gap` apart. */
function closeDistance(world, gap) {
  const [f1, f2] = world.fighters;
  for (let i = 0; i < 4 / STEP; i += 1) {
    if (Math.abs(f2.x - f1.x) <= gap + 0.005) break;
    const dir = f2.x > f1.x ? 1 : -1;
    world.step(STEP, {
      p1: { move: dir, block: false, attack: null, jump: false },
      p2: { move: -dir, block: false, attack: null, jump: false },
    });
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Picks are fixed per scene so the cover shows the same pair every run.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'special' && name !== 'end') {
    // Title: the attract fight has been running for five seconds behind it.
    runFor(world, 5);
    return { screen: SCREEN_TITLE };
  }

  if (name === 'special') {
    world.toSelect();
    world.p1Pick = 0; // Kira — Ember Bolt
    world.p2Pick = 2; // Vex
    world.selectMove(1, 0, true);
    world.selectMove(2, 0, true);
    runFor(world, 9);
    const [f1, f2] = world.fighters;
    // Open a gap so the fireball is caught mid-flight, not point-blank.
    f2.x = Math.min(0.93, f1.x + 0.38);
    f2.facing = -1;
    f1.meter = 100;
    // Fire through the real input path, so the projectile really spawns.
    let fired = false;
    for (let i = 0; i < 1.0 / STEP && !fired; i += 1) {
      world.step(STEP, {
        p1: { move: 0, block: false, attack: 'special', jump: false },
        p2: { move: 0, block: false, attack: null, jump: false },
      });
      fired = world.projectiles.length > 0;
    }
    // A few steps later the Ember Bolt is clearly mid-flight.
    for (let i = 0; i < 0.12 / STEP; i += 1) {
      world.step(STEP, {
        p1: { move: 0, block: false, attack: null, jump: false },
        p2: { move: -1, block: false, attack: null, jump: false },
      });
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    world.toSelect();
    world.p1Pick = 0; // Kira
    world.p2Pick = 1; // Rook
    world.selectMove(1, 0, true);
    world.selectMove(2, 0, true);
    // Kira already holds one round; this round decides the match.
    world.fighters[0].roundsWon = 1;
    world.fighters[1].health = 6;
    for (let i = 0; i < 40 / STEP; i += 1) {
      if (world.phase === PHASE_MATCH_END) break;
      if (world.phase === PHASE_ROUND_END && world.phaseTime > 2.0) {
        // Step through the round-end pause into the match-end screen.
        world.step(STEP, {
          p1: { move: 0, block: false, attack: null, jump: false },
          p2: { move: 0, block: false, attack: null, jump: false },
        });
        continue;
      }
      botStep(world, STEP);
      // Hurry the knockout along if the bots are being polite.
      if (world.phase === PHASE_FIGHT && world.phaseTime > 12) world.fighters[1].health = 4;
    }
    if (world.phase === PHASE_MATCH_END) return { screen: SCREEN_OVER };
    return { screen: SCREEN_ROUND_END };
  }

  // play: Kira vs Rook, mid-fight, a heavy blow landing.
  world.toSelect();
  world.p1Pick = 0;
  world.p2Pick = 1;
  world.selectMove(1, 0, true);
  world.selectMove(2, 0, true);
  runFor(world, 11);
  if (world.phase !== PHASE_FIGHT) runFor(world, 3);
  closeDistance(world, 0.10);
  const [f1, f2] = world.fighters;
  // Wait out any attack already in progress, then throw the heavy kick.
  for (let i = 0; i < 0.6 / STEP && f1.busy; i += 1) {
    world.step(STEP, {
      p1: { move: 0, block: false, attack: null, jump: false },
      p2: { move: 0, block: true, attack: null, jump: false },
    });
  }
  f1.startAttack('heavy');
  // Step until the kick connects (hitstop freezes the world on the very
  // frame it lands), then shoot: the leg is fully extended, Rook is in
  // blockstun and the BLOCK callout is fresh.
  for (let i = 0; i < 0.5 / STEP; i += 1) {
    world.step(STEP, {
      p1: { move: 0, block: false, attack: null, jump: false },
      p2: { move: 0, block: true, attack: null, jump: false },
    });
    if (world.hitstop > 0 || f2.state === 'blockstun') break;
  }
  return { screen: SCREEN_PLAY };
}

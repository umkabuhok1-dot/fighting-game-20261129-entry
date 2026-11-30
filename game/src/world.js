// The match: title attract mode, character select, rounds (best of three),
// the timer, hitstop, screen shake and the simple autopilot that steers a
// fighter when nobody is holding its keys (attract mode and screenshots).
import {
  INTRO_SECONDS, MAX_HEALTH, ROUND_END_SECONDS, ROUND_TIME, ROUNDS_TO_WIN, START_GAP, STEP,
} from './config.js';
import { FIGHTER_DEFS, Fighter } from './fighters.js';
import { Projectile, resolveMeleeHit, resolveProjectileHit } from './combat.js';
import { createParticles } from './particles.js';

export const PHASE_TITLE = 'title';
export const PHASE_SELECT = 'select';
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'round-end';
export const PHASE_MATCH_END = 'match-end';

export function createWorld(random, audio) {
  const fx = createParticles(random);
  const world = {
    time: 0,
    phase: PHASE_TITLE,
    phaseTime: 0,
    round: 1,
    timer: ROUND_TIME,
    fighters: [],
    projectiles: [],
    fx,
    hitstop: 0,
    shake: 0,
    announcement: null,
    roundWinner: null,
    matchWinner: null,
    p1Pick: 0,
    p2Pick: 1,
    p1Locked: false,
    p2Locked: false,
    selectHold: 0,
  };

  function spawnFighters() {
    const f1 = new Fighter(FIGHTER_DEFS[world.p1Pick], 0.5 - START_GAP / 2, 1);
    const f2 = new Fighter(FIGHTER_DEFS[world.p2Pick], 0.5 + START_GAP / 2, -1);
    if (world.p1Pick === world.p2Pick) f2.altPalette = true;
    world.fighters = [f1, f2];
  }

  function startRound() {
    const [f1, f2] = world.fighters;
    f1.reset(0.5 - START_GAP / 2, 1);
    f2.reset(0.5 + START_GAP / 2, -1);
    world.projectiles = [];
    fx.clear();
    world.timer = ROUND_TIME;
    world.phase = PHASE_INTRO;
    world.phaseTime = 0;
    world.announcement = { text: `ROUND ${world.round}`, sub: `${f1.def.name}  vs  ${f2.def.name}`, color: '#ffffff' };
    audio.bell();
  }

  function startMatch() {
    spawnFighters();
    world.round = 1;
    world.fighters[0].roundsWon = 0;
    world.fighters[1].roundsWon = 0;
    startRound();
  }

  function endRound(winner, reason) {
    const [f1, f2] = world.fighters;
    world.roundWinner = winner;
    world.phase = PHASE_ROUND_END;
    world.phaseTime = 0;
    if (winner) {
      winner.roundsWon += 1;
      winner.state = 'win';
      winner.stateTime = 0;
      const loser = winner === f1 ? f2 : f1;
      loser.state = 'ko';
      loser.stateTime = 0;
      loser.vx = 0;
      world.announcement = {
        text: reason === 'time' ? 'TIME UP!' : 'K.O.!',
        sub: `${winner.def.name} TAKES ROUND ${world.round}`,
        color: '#ffd23e',
      };
      audio.ko();
      world.shake = 14;
    } else {
      world.announcement = { text: 'DOUBLE K.O.!', sub: 'Nobody takes this round', color: '#ffffff' };
      audio.ko();
    }
    world.projectiles = [];
  }

  function endMatch() {
    world.matchWinner = world.roundWinner;
    world.phase = PHASE_MATCH_END;
    world.phaseTime = 0;
    world.announcement = null;
    const winner = world.matchWinner;
    if (winner) {
      winner.state = 'win';
      winner.stateTime = 0;
    }
  }

  function nextAfterRoundEnd() {
    const winner = world.roundWinner;
    if (!winner) {
      startRound();
      return;
    }
    if (winner.roundsWon >= ROUNDS_TO_WIN) endMatch();
    else {
      world.round += 1;
      startRound();
    }
  }

  // ---------- autopilot: steers a fighter toward the opponent and attacks ----------

  function autopilot(me, foe) {
    const gap = foe.x - me.x;
    const dist = Math.abs(gap);
    const dir = gap > 0 ? 1 : -1;
    let move = 0;
    let block = false;
    let attack = null;
    let jump = false;
    if (me.busy || me.state === 'jump') return { move, block, attack, jump };
    if (dist > 0.11) move = dir;
    else if (dist < 0.04) move = -dir;
    if (foe.attackActive() && dist < 0.2 && random.next() < 0.45) block = true;
    if (!block && dist < 0.13) {
      const roll = random.next();
      if (roll < 0.5) attack = 'jab';
      else if (roll < 0.8) attack = 'heavy';
      else if (me.meter >= 50) attack = 'special';
    }
    if (dist > 0.3 && random.next() < 0.02) jump = true;
    return { move, block, attack, jump };
  }

  // ---------- per-step updates ----------

  function updateFight(dt, p1, p2) {
    const [f1, f2] = world.fighters;
    f1.face(f2.x);
    f2.face(f1.x);

    if (p1.attack === 'jab') f1.startAttack('jab');
    else if (p1.attack === 'heavy') f1.startAttack('heavy');
    else if (p1.attack === 'special') {
      if (f1.startAttack('special')) spawnSpecial(f1);
    }
    if (p1.jump) f1.startJump();
    if (p2.attack === 'jab') f2.startAttack('jab');
    else if (p2.attack === 'heavy') f2.startAttack('heavy');
    else if (p2.attack === 'special') {
      if (f2.startAttack('special')) spawnSpecial(f2);
    }
    if (p2.jump) f2.startJump();

    f1.update(dt, p1.move, p1.block);
    f2.update(dt, p2.move, p2.block);

    // Melee hits.
    for (const [atk, def] of [[f1, f2], [f2, f1]]) {
      const event = resolveMeleeHit(atk, def, fx);
      if (event) onHitEvent(event, atk, def);
    }
    // Projectiles.
    for (const proj of world.projectiles) {
      proj.update(dt);
      const target = proj.owner === f1 ? f2 : f1;
      const event = resolveProjectileHit(proj, target, fx);
      if (event) onHitEvent(event, proj.owner, target);
    }
    world.projectiles = world.projectiles.filter((p) => !p.dead);

    // Timer.
    world.timer -= dt;
    if (world.timer <= 0) {
      world.timer = 0;
      const winner = f1.health === f2.health ? null : (f1.health > f2.health ? f1 : f2);
      endRound(winner, 'time');
      return;
    }
    // Knockout.
    if (f1.health <= 0 || f2.health <= 0) {
      const winner = f1.health <= 0 && f2.health <= 0 ? null : (f1.health > 0 ? f1 : f2);
      endRound(winner, 'ko');
    }
  }

  function spawnSpecial(f) {
    const kind = f.def.special.kind;
    if (kind === 'fireball' || kind === 'cutter') {
      const y = 0.10;
      world.projectiles.push(new Projectile(f, kind, f.x + f.facing * 0.07, y, f.facing, f.def.special));
      audio.special();
      fx.dustPuff(f.x, 0.84, 4);
    } else if (kind === 'quake') {
      world.projectiles.push(new Projectile(f, kind, f.x + f.facing * 0.09, 0, f.facing, f.def.special));
      audio.special();
      fx.shockwave(f.x, 0.84, f.def.accent);
      world.shake = Math.max(world.shake, 8);
    } else if (kind === 'rush') {
      audio.special();
      fx.dustPuff(f.x, 0.84, 8);
    }
  }

  function onHitEvent(event, attacker, defender) {
    world.hitstop = event.hitstop / 60;
    if (event.type === 'hit') {
      world.shake = Math.max(world.shake, event.damage >= 11 ? 9 : 5);
      if (event.ko) world.shake = 14;
      if (event.damage >= 11) audio.heavy();
      else audio.punch();
    } else {
      audio.block();
    }
  }

  function updateAttract(dt) {
    if (world.fighters.length === 0) spawnFighters();
    const [f1, f2] = world.fighters;
    const a1 = autopilot(f1, f2);
    const a2 = autopilot(f2, f1);
    if (a1.attack === 'jab') f1.startAttack('jab');
    else if (a1.attack === 'heavy') f1.startAttack('heavy');
    else if (a1.attack === 'special' && f1.startAttack('special')) spawnSpecial(f1);
    if (a1.jump) f1.startJump();
    if (a2.attack === 'jab') f2.startAttack('jab');
    else if (a2.attack === 'heavy') f2.startAttack('heavy');
    else if (a2.attack === 'special' && f2.startAttack('special')) spawnSpecial(f2);
    if (a2.jump) f2.startJump();
    f1.face(f2.x);
    f2.face(f1.x);
    f1.update(dt, a1.move, a1.block);
    f2.update(dt, a2.move, a2.block);
    for (const [atk, def] of [[f1, f2], [f2, f1]]) {
      const event = resolveMeleeHit(atk, def, fx);
      if (event) onHitEvent(event, atk, def);
    }
    for (const proj of world.projectiles) {
      proj.update(dt);
      const target = proj.owner === f1 ? f2 : f1;
      const event = resolveProjectileHit(proj, target, fx);
      if (event) onHitEvent(event, proj.owner, target);
    }
    world.projectiles = world.projectiles.filter((p) => !p.dead);
    // The demo never ends: a fallen fighter gets back up.
    if (f1.health <= 0 || f2.health <= 0) {
      f1.health = MAX_HEALTH;
      f2.health = MAX_HEALTH;
      f1.state = 'idle';
      f2.state = 'idle';
    }
  }

  // ---------- public step ----------

  world.step = function step(dt, input) {
    world.time += dt;
    world.phaseTime += dt;
    if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
    fx.update(dt, 1280, 720);

    if (world.hitstop > 0) {
      world.hitstop -= dt;
      return;
    }

    if (world.phase === PHASE_TITLE) {
      updateAttract(dt);
      return;
    }
    if (world.phase === PHASE_SELECT) {
      // Selection steering is handled by main.js through selectMove(); the
      // fighters idle behind the panels.
      if (world.fighters.length === 0) spawnFighters();
      const [f1, f2] = world.fighters;
      f1.update(dt, 0, false);
      f2.update(dt, 0, false);
      return;
    }
    if (world.phase === PHASE_INTRO) {
      const [f1, f2] = world.fighters;
      f1.update(dt, 0, false);
      f2.update(dt, 0, false);
      if (world.phaseTime > 0.7 && world.announcement && world.announcement.text.startsWith('ROUND')) {
        world.announcement = { text: 'FIGHT!', sub: '', color: '#ffd23e' };
        audio.bell();
      }
      if (world.phaseTime >= INTRO_SECONDS) {
        world.phase = PHASE_FIGHT;
        world.phaseTime = 0;
        world.announcement = null;
      }
      return;
    }
    if (world.phase === PHASE_FIGHT) {
      updateFight(dt, input.p1, input.p2);
      return;
    }
    if (world.phase === PHASE_ROUND_END) {
      const [f1, f2] = world.fighters;
      f1.update(dt, 0, false);
      f2.update(dt, 0, false);
      if (world.phaseTime >= ROUND_END_SECONDS) nextAfterRoundEnd();
      return;
    }
    if (world.phase === PHASE_MATCH_END) {
      const [f1, f2] = world.fighters;
      f1.update(dt, 0, false);
      f2.update(dt, 0, false);
    }
  };

  /** Character-select steering: dir -1/0/1 cycles, lock confirms. */
  world.selectMove = function selectMove(player, dir, lock) {
    if (world.phase !== PHASE_SELECT) return;
    if (player === 1 && !world.p1Locked) {
      if (dir !== 0) {
        world.p1Pick = (world.p1Pick + FIGHTER_DEFS.length + dir) % FIGHTER_DEFS.length;
        audio.select();
      }
      if (lock) {
        world.p1Locked = true;
        audio.confirm();
      }
    }
    if (player === 2 && !world.p2Locked) {
      if (dir !== 0) {
        world.p2Pick = (world.p2Pick + FIGHTER_DEFS.length + dir) % FIGHTER_DEFS.length;
        audio.select();
      }
      if (lock) {
        world.p2Locked = true;
        audio.confirm();
      }
    }
    if (world.p1Locked && world.p2Locked) startMatch();
  };

  world.toSelect = function toSelect() {
    world.phase = PHASE_SELECT;
    world.phaseTime = 0;
    world.p1Pick = 0;
    world.p2Pick = 1;
    world.p1Locked = false;
    world.p2Locked = false;
    spawnFighters();
  };

  world.toTitle = function toTitle() {
    world.phase = PHASE_TITLE;
    world.phaseTime = 0;
    world.announcement = null;
    world.roundWinner = null;
    world.matchWinner = null;
    spawnFighters();
  };

  world.startMatch = startMatch;
  world.autopilot = autopilot;
  world.spawnFighters = spawnFighters;
  world.startRound = startRound;

  spawnFighters();
  return world;
}

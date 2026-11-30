// Hit resolution and projectiles: who a blow lands on, how hard, and what
// flies across the stage afterwards. Pure rules — no drawing here.
import {
  CHIP_SHARE, HITSTOP_HEAVY, HITSTOP_LIGHT, HITSTOP_SPECIAL,
  METER_ON_BLOCK, METER_ON_DEAL, METER_ON_TAKE,
} from './config.js';

/** A projectile travelling across the stage (fireball, gale cutter, quake wave). */
export class Projectile {
  constructor(owner, kind, x, y, direction, move) {
    this.owner = owner;
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.direction = direction;
    this.speed = move.speed;
    this.damage = move.damage;
    this.knockback = move.knockback;
    this.hitstun = move.hitstun;
    this.hitstop = move.hitstop;
    this.size = move.size;
    this.life = 2.2;
    this.dead = false;
  }

  update(dt) {
    this.x += this.direction * this.speed * dt;
    this.life -= dt;
    if (this.life <= 0 || this.x < -0.05 || this.x > 1.05) this.dead = true;
  }
}

function hitstopFor(move, kind) {
  if (kind === 'special') return HITSTOP_SPECIAL;
  if (kind === 'heavy') return HITSTOP_HEAVY;
  return HITSTOP_LIGHT;
}

/**
 * Resolve one attacker's active hitbox against the defender this step.
 * Returns an event object when the blow connects, else null. `fx` is the
 * particle system the caller passes in for sparks and floating numbers.
 */
export function resolveMeleeHit(attacker, defender, fx) {
  if (!attacker.attackActive() || attacker.attackHit) return null;
  const gap = Math.abs(defender.x - attacker.x);
  const reach = attacker.attackReach() + defender.size.w / 2;
  const vertical = Math.abs(defender.y - attacker.y) < 0.22;
  if (gap > reach || !vertical) return null;
  // A blow only lands when the defender is in front of the attacker.
  if (Math.sign(defender.x - attacker.x) !== attacker.facing && gap > 0.01) return null;
  attacker.attackHit = true;
  return applyHit(attacker, defender, attacker.attack, attacker.attackKind, fx);
}

/** Resolve one projectile against its target. Returns an event or null. */
export function resolveProjectileHit(projectile, defender, fx) {
  if (projectile.dead) return null;
  const gap = Math.abs(defender.x - projectile.x);
  const vertical = Math.abs(defender.y - projectile.y) < 0.20;
  if (gap > defender.size.w / 2 + projectile.size || !vertical) return null;
  projectile.dead = true;
  return applyHit(projectile.owner, defender, {
    damage: projectile.damage, knockback: projectile.knockback,
    hitstun: projectile.hitstun, hitstop: projectile.hitstop,
  }, 'special', fx);
}

/**
 * Apply a landed blow: damage (or chip through a block), knockback, stun,
 * meter for both sides, sparks, a floating number and the hitstop length.
 */
export function applyHit(attacker, defender, move, kind, fx) {
  const blocked = defender.blocking && defender.onGround
    && Math.sign(attacker.x - defender.x) === defender.facing;
  // Hit position in the fixed 1280x720 reference space the renderer scales
  // to the real canvas (sparks, rings and floating text all live there).
  const hx = defender.x * 1280;
  const hy = (0.84 - defender.y) * 720 - defender.size.h * 720 * 0.55;
  if (blocked) {
    const chip = Math.max(1, Math.round(move.damage * CHIP_SHARE));
    defender.health = Math.max(0, defender.health - chip);
    defender.state = 'blockstun';
    defender.stateTime = 0;
    defender.vx = defender.facing * -move.knockback * 0.25;
    attacker.gainMeter(METER_ON_BLOCK);
    defender.gainMeter(METER_ON_BLOCK);
    fx.blockSpark(hx, hy, defender.facing);
    fx.floatText(hx, hy - 30, `BLOCK`, '#9db8dd');
    return { type: 'block', damage: chip, hitstop: 3, x: hx, y: hy };
  }
  defender.health = Math.max(0, defender.health - move.damage);
  defender.state = 'hit';
  defender.stateTime = 0;
  defender.flash = 0.12;
  defender.vx = -defender.facing * move.knockback;
  defender.combo = 0;
  attacker.combo += 1;
  attacker.comboTimer = 1.4;
  attacker.gainMeter(METER_ON_DEAL);
  defender.gainMeter(METER_ON_TAKE);
  const sparkColor = kind === 'special' ? attacker.def.accent : '#ffd23e';
  fx.hitSpark(hx, hy, sparkColor, kind === 'heavy' || kind === 'special' ? 16 : 10);
  fx.floatText(hx, hy - 30, `${move.damage}`, '#ffffff');
  if (attacker.combo >= 2) fx.floatText(hx, hy - 62, `${attacker.combo} HITS!`, attacker.def.accent);
  return {
    type: 'hit', damage: move.damage, hitstop: hitstopFor(move, kind), x: hx, y: hy,
    ko: defender.health <= 0,
  };
}

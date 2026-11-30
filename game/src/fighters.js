// The four fighters of Ashfall Clash: original characters, each with a
// silhouette, a palette, a walk speed and three moves that feel different.
// Ranges are stage-width units (the stage is 1 wide); times are seconds.
import { GRAVITY, MAX_HEALTH, MAX_METER } from './config.js';

export const FIGHTER_DEFS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'Ember Fist',
    tagline: 'Fast fists, burning finish.',
    body: '#e8442e', dark: '#8f1d12', light: '#ffb347', accent: '#ffd23e',
    skin: '#f2c09a', hair: '#ff7a1a',
    bulk: 1.0, speed: 0.44, jump: 1.18,
    jab:   { startup: 0.07, active: 0.06, recovery: 0.12, range: 0.085, damage: 6,  knockback: 0.10, hitstun: 0.34, hitstop: 4 },
    heavy: { startup: 0.15, active: 0.08, recovery: 0.24, range: 0.105, damage: 11, knockback: 0.30, hitstun: 0.48, hitstop: 7 },
    special: { kind: 'fireball', name: 'Ember Bolt', startup: 0.18, active: 0.05, recovery: 0.30, range: 0.09, damage: 14, knockback: 0.34, hitstun: 0.55, hitstop: 9, speed: 0.85, size: 0.030 },
  },
  {
    id: 'rook',
    name: 'ROOK',
    title: 'Stone Breaker',
    tagline: 'Slow, heavy, unstoppable.',
    body: '#4a6fa5', dark: '#24344f', light: '#9db8dd', accent: '#d8e6ff',
    skin: '#d9a06b', hair: '#c9c2b4',
    bulk: 1.32, speed: 0.30, jump: 0.98,
    jab:   { startup: 0.10, active: 0.07, recovery: 0.16, range: 0.090, damage: 8,  knockback: 0.16, hitstun: 0.38, hitstop: 5 },
    heavy: { startup: 0.22, active: 0.10, recovery: 0.32, range: 0.115, damage: 15, knockback: 0.48, hitstun: 0.60, hitstop: 8 },
    special: { kind: 'quake', name: 'Quake Slam', startup: 0.26, active: 0.08, recovery: 0.38, range: 0.13, damage: 18, knockback: 0.55, hitstun: 0.65, hitstop: 9, speed: 0.55, size: 0.042 },
  },
  {
    id: 'vex',
    name: 'VEX',
    title: 'Gale Dancer',
    tagline: 'Long reach, quicker feet.',
    body: '#17a398', dark: '#0b4f49', light: '#8fe8d8', accent: '#eafff8',
    skin: '#e8b98d', hair: '#0e3b38',
    bulk: 0.92, speed: 0.48, jump: 1.24,
    jab:   { startup: 0.06, active: 0.05, recovery: 0.10, range: 0.090, damage: 5,  knockback: 0.08, hitstun: 0.30, hitstop: 3 },
    heavy: { startup: 0.13, active: 0.09, recovery: 0.20, range: 0.130, damage: 9,  knockback: 0.26, hitstun: 0.44, hitstop: 6 },
    special: { kind: 'cutter', name: 'Gale Cutter', startup: 0.14, active: 0.05, recovery: 0.24, range: 0.09, damage: 8, knockback: 0.20, hitstun: 0.40, hitstop: 6, speed: 1.15, size: 0.022 },
  },
  {
    id: 'nyx',
    name: 'NYX',
    title: 'Umbral Shade',
    tagline: 'Vanish. Reappear. Strike.',
    body: '#7b4fd0', dark: '#3a2066', light: '#c3a6f5', accent: '#f0e6ff',
    skin: '#cbb3e6', hair: '#2a1548',
    bulk: 0.96, speed: 0.46, jump: 1.20,
    jab:   { startup: 0.07, active: 0.06, recovery: 0.11, range: 0.088, damage: 6,  knockback: 0.10, hitstun: 0.34, hitstop: 4 },
    heavy: { startup: 0.14, active: 0.08, recovery: 0.22, range: 0.108, damage: 10, knockback: 0.28, hitstun: 0.46, hitstop: 6 },
    special: { kind: 'rush', name: 'Umbral Rush', startup: 0.10, active: 0.22, recovery: 0.26, range: 0.10, damage: 16, knockback: 0.42, hitstun: 0.55, hitstop: 9, speed: 1.5, size: 0.036 },
  },
];

/** A fighter's body width/height in stage units (height scales with bulk). */
export function fighterSize(def) {
  return { w: 0.052 * def.bulk, h: 0.36 * (0.92 + def.bulk * 0.10) };
}

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.x = x;            // centre, stage-width units
    this.y = 0;            // height above the ground, stage-height units
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;  // 1 = right, -1 = left
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.state = 'idle';
    this.stateTime = 0;
    this.attack = null;    // current move def while attacking
    this.attackKind = null;
    this.attackHit = false;
    this.roundsWon = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.walkPhase = 0;
    this.flash = 0;        // white hit-flash timer
    this.altPalette = false;
    this.blocking = false;
  }

  get size() {
    return fighterSize(this.def);
  }

  get busy() {
    return this.state === 'jab' || this.state === 'heavy' || this.state === 'special'
      || this.state === 'hit' || this.state === 'blockstun' || this.state === 'ko';
  }

  get onGround() {
    return this.y <= 0;
  }

  reset(x, facing) {
    this.x = x;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.state = 'idle';
    this.stateTime = 0;
    this.attack = null;
    this.attackKind = null;
    this.attackHit = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.flash = 0;
    this.blocking = false;
  }

  gainMeter(amount) {
    this.meter = Math.min(MAX_METER, this.meter + amount);
  }

  startAttack(kind) {
    const move = this.def[kind];
    if (!move || this.busy || !this.onGround) return false;
    if (kind === 'special' && this.meter < 50) return false;
    if (kind === 'special') this.meter -= 50;
    this.state = kind;
    this.stateTime = 0;
    this.attack = move;
    this.attackKind = kind;
    this.attackHit = false;
    this.vx = 0;
    return true;
  }

  startJump() {
    if (this.busy || !this.onGround) return false;
    this.vy = this.def.jump;
    this.state = 'jump';
    this.stateTime = 0;
    return true;
  }

  /** True while the current attack is in its active (can-hit) window. */
  attackActive() {
    if (!this.attack) return false;
    const t = this.stateTime;
    return t >= this.attack.startup && t < this.attack.startup + this.attack.active;
  }

  /** How far the current attack reaches from the fighter's centre. */
  attackReach() {
    if (!this.attack) return 0;
    return this.size.w / 2 + this.attack.range;
  }

  update(dt, direction, wantBlock) {
    this.stateTime += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.state === 'ko' || this.state === 'win') {
      this.vx = 0;
      return;
    }

    // Attack states run their clock, then return to idle.
    if (this.state === 'jab' || this.state === 'heavy' || this.state === 'special') {
      const total = this.attack.startup + this.attack.active + this.attack.recovery;
      // Umbral Rush carries the fighter forward during its active window.
      if (this.attackKind === 'special' && this.def.special.kind === 'rush' && this.attackActive()) {
        this.x += this.facing * this.def.special.speed * dt;
      }
      if (this.stateTime >= total) {
        this.state = 'idle';
        this.stateTime = 0;
        this.attack = null;
        this.attackKind = null;
      }
      this.applyPhysics(dt);
      return;
    }

    if (this.state === 'hit' || this.state === 'blockstun') {
      const stun = this.state === 'hit' ? 0.42 : 0.28;
      this.applyPhysics(dt);
      if (this.stateTime >= stun) {
        this.state = 'idle';
        this.stateTime = 0;
      }
      return;
    }

    // Free states: walk, jump, crouch, block.
    this.blocking = wantBlock && this.onGround;
    if (this.state === 'jump') {
      // Air steering, weaker than walking.
      this.x += direction * this.def.speed * 0.6 * dt;
      this.applyPhysics(dt);
      if (this.onGround && this.vy <= 0) {
        this.state = 'idle';
        this.stateTime = 0;
      }
      return;
    }
    if (this.blocking) {
      this.state = 'block';
      this.vx = 0;
    } else if (wantBlock && this.onGround) {
      this.state = 'crouch';
      this.vx = 0;
    } else if (direction !== 0) {
      this.state = 'walk';
      this.walkPhase += dt * 11;
      this.x += direction * this.def.speed * dt;
    } else {
      this.state = 'idle';
      this.vx = 0;
    }
    this.applyPhysics(dt);
  }

  applyPhysics(dt) {
    // Knockback slides and decays; walking moves x directly, not through vx.
    this.vx *= Math.max(0, 1 - 6 * dt);
    if (!this.onGround || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
      }
    }
    this.x += this.vx * dt;
    this.x = Math.max(0.03, Math.min(0.97, this.x));
  }

  /** Face the opponent while free; fighters never turn mid-attack. */
  face(opponentX) {
    if (!this.busy && this.state !== 'jump') {
      this.facing = opponentX >= this.x ? 1 : -1;
    }
  }
}

// Particles and floating text: hit sparks, block sparks, dust, shockwave
// rings and the drifting embers that hang over the stage. All drawing of
// these lives in render.js; this file only owns their motion and lifetime.
import { createRandom } from './random.js';

export function createParticles(random) {
  const sparks = [];
  const texts = [];
  const rings = [];
  const dust = [];
  const embers = [];
  for (let i = 0; i < 26; i += 1) {
    embers.push({
      x: random.next(), y: random.next(), size: random.range(1.5, 3.5),
      speed: random.range(0.008, 0.03), sway: random.range(0.5, 2), phase: random.next() * 6.28,
    });
  }

  return {
    sparks, texts, rings, dust, embers,

    hitSpark(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        const angle = random.next() * Math.PI * 2;
        const speed = random.range(140, 420);
        sparks.push({
          x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
          life: random.range(0.12, 0.3), max: 0.3, color, size: random.range(2, 5),
        });
      }
      rings.push({ x, y, radius: 6, max: 46, life: 0.22, maxLife: 0.22, color });
    },

    blockSpark(x, y, facing) {
      for (let i = 0; i < 8; i += 1) {
        sparks.push({
          x, y: y + random.range(-14, 14), vx: -facing * random.range(120, 300),
          vy: random.range(-120, 120), life: random.range(0.1, 0.22), max: 0.22,
          color: '#9db8dd', size: random.range(2, 4),
        });
      }
    },

    dustPuff(x, y, count = 6) {
      for (let i = 0; i < count; i += 1) {
        dust.push({
          x: x + random.range(-14, 14), y, vx: random.range(-40, 40),
          vy: random.range(-70, -10), life: random.range(0.25, 0.5), max: 0.5,
          size: random.range(4, 9),
        });
      }
    },

    floatText(x, y, text, color) {
      texts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    },

    shockwave(x, y, color) {
      rings.push({ x, y, radius: 10, max: 130, life: 0.4, maxLife: 0.4, color });
    },

    update(dt, width, height) {
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 500 * dt;
        s.life -= dt;
      }
      for (const d of dust) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.life -= dt;
      }
      for (const r of rings) {
        r.life -= dt;
        r.radius = r.max * (1 - r.life / r.maxLife);
      }
      for (const t of texts) {
        t.y -= 42 * dt;
        t.life -= dt;
      }
      for (const e of embers) {
        e.y -= e.speed * dt * 60 / 60;
        e.phase += dt * e.sway;
        e.x += Math.sin(e.phase) * 0.0004;
        if (e.y < -0.02) {
          e.y = 1.02;
          e.x = random.next();
        }
      }
      for (let i = sparks.length - 1; i >= 0; i -= 1) if (sparks[i].life <= 0) sparks.splice(i, 1);
      for (let i = dust.length - 1; i >= 0; i -= 1) if (dust[i].life <= 0) dust.splice(i, 1);
      for (let i = rings.length - 1; i >= 0; i -= 1) if (rings[i].life <= 0) rings.splice(i, 1);
      for (let i = texts.length - 1; i >= 0; i -= 1) if (texts[i].life <= 0) texts.splice(i, 1);
    },

    clear() {
      sparks.length = 0;
      texts.length = 0;
      rings.length = 0;
      dust.length = 0;
    },
  };
}

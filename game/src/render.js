// Everything the player sees: the dusk rooftop stage, the four fighters
// drawn as vector figures with a pose per state, the HUD (health, timer,
// round pips, meters) and every screen from title to match end.
import { GROUND_Y, MAX_HEALTH, MAX_METER } from './config.js';
import { FIGHTER_DEFS } from './fighters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ROUND_END = 'round-end';
export const SCREEN_OVER = 'over';

const FONT_HEAD = '"Arial Black", "Segoe UI", sans-serif';
const FONT_BODY = '"Segoe UI", Arial, sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let shownHealth = [MAX_HEALTH, MAX_HEALTH];
  let time = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function groundY() {
    return H * GROUND_Y;
  }
  function px(x) {
    return x * W;
  }
  function py(y) {
    return groundY() - y * H;
  }

  // ---------- stage ----------

  function drawStage(world) {
    // Dusk sky.
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a1033');
    sky.addColorStop(0.45, '#4b2350');
    sky.addColorStop(0.75, '#a83c32');
    sky.addColorStop(1, '#2a1210');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Low sun and drifting embers behind the fighters.
    const sunX = W * 0.72;
    const sunY = H * 0.34;
    const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.22);
    sun.addColorStop(0, 'rgba(255, 190, 90, 0.95)');
    sun.addColorStop(0.35, 'rgba(255, 120, 60, 0.55)');
    sun.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(sunX - H * 0.25, sunY - H * 0.25, H * 0.5, H * 0.5);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, H * 0.055, 0, Math.PI * 2);
    ctx.fill();

    // Distant skyline.
    ctx.fillStyle = '#241533';
    let bx = 0;
    const seedHeights = [0.30, 0.22, 0.34, 0.26, 0.38, 0.24, 0.31, 0.28, 0.36, 0.23, 0.32, 0.27];
    for (let i = 0; bx < W; i += 1) {
      const bw = W * 0.09;
      const bh = H * seedHeights[i % seedHeights.length];
      ctx.fillRect(bx, groundY() - H * 0.10 - bh, bw, bh + H * 0.10);
      bx += bw + 2;
    }
    // Rooftop floor.
    const floor = ctx.createLinearGradient(0, groundY(), 0, H);
    floor.addColorStop(0, '#3a2a3f');
    floor.addColorStop(0.12, '#2c1f31');
    floor.addColorStop(1, '#171019');
    ctx.fillStyle = floor;
    ctx.fillRect(0, groundY(), W, H - groundY());
    ctx.fillStyle = 'rgba(255, 150, 80, 0.25)';
    ctx.fillRect(0, groundY(), W, 3);
    // Floor tiles.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i += 1) {
      const x = (i / 8) * W;
      ctx.beginPath();
      ctx.moveTo(x, groundY() + 4);
      ctx.lineTo(x - W * 0.03, H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, groundY() + (H - groundY()) * 0.45);
    ctx.lineTo(W, groundY() + (H - groundY()) * 0.45);
    ctx.stroke();

    // Braziers at both ends, flames flickering.
    drawBrazier(W * 0.045, world.time);
    drawBrazier(W * 0.955, world.time);

    // Drifting embers.
    for (const e of world.fx.embers) {
      ctx.fillStyle = `rgba(255, ${140 + Math.floor(60 * Math.sin(e.phase))}, 60, 0.75)`;
      ctx.beginPath();
      ctx.arc(e.x * W, e.y * H, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBrazier(x, t) {
    const gy = groundY();
    ctx.fillStyle = '#1c1420';
    ctx.fillRect(x - 16, gy - 46, 32, 46);
    ctx.fillStyle = '#4a2c1c';
    ctx.beginPath();
    ctx.moveTo(x - 22, gy - 46);
    ctx.lineTo(x + 22, gy - 46);
    ctx.lineTo(x + 14, gy - 58);
    ctx.lineTo(x - 14, gy - 58);
    ctx.closePath();
    ctx.fill();
    const flick = Math.sin(t * 9 + x) * 4;
    const flame = ctx.createRadialGradient(x, gy - 66, 2, x, gy - 66, 26);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 120, 40, 0.7)');
    flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(x, gy - 66 + flick * 0.4, 13, 22 + flick, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------- fighters ----------

  function drawHeadgear(def, f) {
    if (def.id === 'kira') {
      // Flame tuft.
      ctx.fillStyle = def.hair;
      ctx.beginPath();
      ctx.moveTo(-12, -146);
      ctx.quadraticCurveTo(-16, -168, -4, -162);
      ctx.quadraticCurveTo(0, -176, 6, -162);
      ctx.quadraticCurveTo(16, -166, 12, -146);
      ctx.closePath();
      ctx.fill();
    } else if (def.id === 'rook') {
      // Horned helm.
      ctx.fillStyle = '#8b8f98';
      ctx.beginPath();
      ctx.arc(2, -138, 18, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-16, -142, 36, 6);
      ctx.strokeStyle = '#e8e2d2';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-14, -150);
      ctx.quadraticCurveTo(-26, -162, -30, -150);
      ctx.moveTo(18, -150);
      ctx.quadraticCurveTo(30, -162, 34, -150);
      ctx.stroke();
    } else if (def.id === 'vex') {
      // Headband with tails.
      ctx.fillStyle = def.accent;
      ctx.fillRect(-15, -148, 34, 6);
      ctx.beginPath();
      ctx.moveTo(-14, -144);
      ctx.lineTo(-30, -128 + Math.sin(time * 6) * 4);
      ctx.lineTo(-24, -146);
      ctx.closePath();
      ctx.fill();
    } else if (def.id === 'nyx') {
      // Hood.
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.arc(0, -136, 20, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(20, -158, 0, -160);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ---------- projectiles & particles ----------

  function drawProjectiles(world) {
    for (const p of world.projectiles) {
      const x = px(p.x);
      const y = py(p.y + 0.10);
      const r = p.size * W;
      if (p.kind === 'quake') {
        ctx.fillStyle = p.owner.def.accent;
        ctx.beginPath();
        ctx.ellipse(x, groundY() - 8, r * 1.6, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(x, groundY() - 8, r * 0.8, r * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const grad = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, p.owner.def.accent);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.owner.def.body;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawParticles(fx) {
    // Particles live in the fixed 1280x720 reference space; scale to canvas.
    ctx.save();
    ctx.scale(W / 1280, H / 720);
    for (const d of fx.dust) {
      ctx.fillStyle = `rgba(200, 180, 160, ${0.5 * (d.life / d.max)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of fx.rings) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const s of fx.sparks) {
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.lineWidth = s.size * 0.7;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.02, s.y - s.vy * 0.02);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'center';
    for (const t of fx.texts) {
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.5);
      ctx.font = `900 23px ${FONT_HEAD}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // ---------- HUD ----------

  function drawHealthBar(x, y, w, h, health, shown, flip, name, color, pips, meter) {
    // Name and round pips.
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = `900 ${Math.round(H * 0.028)}px ${FONT_HEAD}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, flip ? x + w : x, y - 8);
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < pips ? color : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc((flip ? x + w : x) + (flip ? -i * 22 : i * 22) + (flip ? -8 : 8), y - 26, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Frame.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#3a0d12';
    ctx.fillRect(x, y, w, h);
    // Ghost (delayed) bar, then live bar.
    const shownW = (shown / MAX_HEALTH) * w;
    const liveW = (health / MAX_HEALTH) * w;
    ctx.fillStyle = '#f5e6c8';
    if (flip) ctx.fillRect(x + w - shownW, y, shownW, h);
    else ctx.fillRect(x, y, shownW, h);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    if (flip) ctx.fillRect(x + w - liveW, y, liveW, h);
    else ctx.fillRect(x, y, liveW, h);
    // Meter bar under the health bar.
    const mw = w * 0.7;
    const mx = flip ? x + w - mw : x;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(mx - 2, y + h + 7, mw + 4, 10);
    ctx.fillStyle = '#12233a';
    ctx.fillRect(mx, y + h + 9, mw, 6);
    ctx.fillStyle = meter >= 50 ? '#ffd23e' : '#5aa9ff';
    ctx.fillRect(mx, y + h + 9, mw * (meter / MAX_METER), 6);
    if (meter >= 50) {
      ctx.textAlign = flip ? 'right' : 'left';
      ctx.font = `900 ${Math.round(H * 0.02)}px ${FONT_HEAD}`;
      ctx.fillStyle = '#ffd23e';
      ctx.fillText('SPECIAL READY', flip ? mx + mw : mx, y + h + 32);
    }
  }

  function drawHUD(world) {
    const [f1, f2] = world.fighters;
    const margin = W * 0.03;
    const barW = W * 0.38;
    const barH = Math.max(14, H * 0.028);
    const barY = H * 0.055;
    // Ghost bars chase the real health.
    shownHealth[0] += (f1.health - shownHealth[0]) * 0.06;
    shownHealth[1] += (f2.health - shownHealth[1]) * 0.06;
    if (Math.abs(shownHealth[0] - f1.health) < 0.4) shownHealth[0] = f1.health;
    if (Math.abs(shownHealth[1] - f2.health) < 0.4) shownHealth[1] = f2.health;

    drawHealthBar(margin, barY, barW, barH, f1.health, shownHealth[0], false,
      `${f1.def.name}  ·  P1`, f1.def.body, f1.roundsWon, f1.meter);
    drawHealthBar(W - margin - barW, barY, barW, barH, f2.health, shownHealth[1], true,
      `P2  ·  ${f2.def.name}`, f2.def.body, f2.roundsWon, f2.meter);

    // Timer.
    const tcx = W / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(tcx - 34, barY - 10, 68, 52);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.strokeRect(tcx - 34, barY - 10, 68, 52);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(H * 0.042)}px ${FONT_HEAD}`;
    ctx.fillStyle = world.timer <= 10 ? '#ff5a4e' : '#ffffff';
    ctx.fillText(String(Math.max(0, Math.ceil(world.timer))), tcx, barY + 26);

    // Round label.
    ctx.font = `900 ${Math.round(H * 0.02)}px ${FONT_HEAD}`;
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(`ROUND ${world.round}`, tcx, barY + 62);

    // Controls hint, small, at the bottom.
    ctx.font = `${Math.round(H * 0.019)}px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('P1: WASD move · F punch · G kick · H special (50 meter) · S block      P2: Arrows move · , punch · . kick · / special · ↓ block      P pause · M mute', tcx, H - 10);
  }

  function banner(text, sub, color) {
    const cx = W / 2;
    const cy = H * 0.42;
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(H * 0.11)}px ${FONT_HEAD}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(text, cx, cy);
    ctx.fillStyle = color || '#ffd23e';
    ctx.fillText(text, cx, cy);
    if (sub) {
      ctx.font = `900 ${Math.round(H * 0.032)}px ${FONT_HEAD}`;
      ctx.lineWidth = 6;
      ctx.strokeText(sub, cx, cy + H * 0.06);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(sub, cx, cy + H * 0.06);
    }
  }

  // ---------- screens ----------

  function drawTitle(world, ui) {
    // The attract fight plays behind the panel.
    drawWorld(world, false);
    ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(H * 0.13)}px ${FONT_HEAD}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText('ASHFALL', W / 2, H * 0.30);
    const grad = ctx.createLinearGradient(0, H * 0.18, 0, H * 0.32);
    grad.addColorStop(0, '#ffd23e');
    grad.addColorStop(1, '#ff5a2a');
    ctx.fillStyle = grad;
    ctx.fillText('ASHFALL', W / 2, H * 0.30);
    ctx.strokeText('CLASH', W / 2, H * 0.43);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('CLASH', W / 2, H * 0.43);
    ctx.font = `900 ${Math.round(H * 0.026)}px ${FONT_HEAD}`;
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('A TWO-PLAYER FIGHTING GAME  ·  BEST OF THREE ROUNDS', W / 2, H * 0.50);
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 3);
    ctx.font = `900 ${Math.round(H * 0.034)}px ${FONT_HEAD}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PRESS ENTER OR CLICK TO START', W / 2, H * 0.60);
    ctx.globalAlpha = 1;
    ctx.font = `${Math.round(H * 0.024)}px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('P1 — WASD move · F punch · G kick · H special · S block', W / 2, H * 0.70);
    ctx.fillText('P2 — Arrow keys move · , punch · . kick · / special · ↓ block', W / 2, H * 0.745);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('Four fighters. One rooftop. No mercy, no network — everything runs from these files.', W / 2, H * 0.82);
    if (ui.best > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = `900 ${Math.round(H * 0.022)}px ${FONT_HEAD}`;
      ctx.fillText(`MATCHES PLAYED ON THIS MACHINE: ${ui.best}`, W / 2, H * 0.88);
    }
  }

  function drawSelect(world, ui) {
    drawStage(world);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(H * 0.06)}px ${FONT_HEAD}`;
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText('CHOOSE YOUR FIGHTER', W / 2, H * 0.12);
    ctx.fillText('CHOOSE YOUR FIGHTER', W / 2, H * 0.12);
    drawSelectPanel(ui.p1Pick, 0, 'PLAYER 1', 'A / D to change · F to lock', ui.p1Locked, '#ff5a4e');
    drawSelectPanel(ui.p2Pick, 1, 'PLAYER 2', '← / → to change · . to lock', ui.p2Locked, '#5aa9ff');
    if (ui.p1Locked && ui.p2Locked) {
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 4);
      ctx.font = `900 ${Math.round(H * 0.036)}px ${FONT_HEAD}`;
      ctx.fillStyle = '#ffd23e';
      ctx.fillText('GET READY…', W / 2, H * 0.93);
      ctx.globalAlpha = 1;
    }
  }

  function drawSelectPanel(pick, side, label, hint, locked, color) {
    const def = FIGHTER_DEFS[pick];
    const panelW = W * 0.34;
    const panelH = H * 0.62;
    const x = side === 0 ? W * 0.06 : W - 0.06 - panelW;
    const y = H * 0.18;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, panelW, panelH);
    ctx.strokeStyle = locked ? '#ffd23e' : color;
    ctx.lineWidth = locked ? 5 : 3;
    ctx.strokeRect(x, y, panelW, panelH);
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(H * 0.026)}px ${FONT_HEAD}`;
    ctx.fillStyle = color;
    ctx.fillText(label, x + panelW / 2, y + H * 0.05);
    // Portrait: the fighter drawn large, idle.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 6, y + H * 0.07, panelW - 12, panelH * 0.52);
    ctx.clip();
    const fake = {
      def, x: 0, y: 0, facing: side === 0 ? 1 : -1, state: 'idle', stateTime: 0,
      walkPhase: 0, flash: 0, size: { w: 0.05, h: 0.30 }, attack: null, attackActive: () => false,
    };
    // Portrait: the fighter drawn large, standing in the panel.
    drawFighterAt(fake, x + panelW / 2, y + panelH * 0.52);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(H * 0.05)}px ${FONT_HEAD}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(def.name, x + panelW / 2, y + panelH * 0.66);
    ctx.font = `900 ${Math.round(H * 0.024)}px ${FONT_HEAD}`;
    ctx.fillStyle = def.accent;
    ctx.fillText(def.title.toUpperCase(), x + panelW / 2, y + panelH * 0.72);
    ctx.font = `${Math.round(H * 0.022)}px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(def.tagline, x + panelW / 2, y + panelH * 0.78);
    ctx.fillText(`${def.special.name} — special (50 meter)`, x + panelW / 2, y + panelH * 0.84);
    ctx.fillStyle = locked ? '#ffd23e' : 'rgba(255,255,255,0.6)';
    ctx.font = `900 ${Math.round(H * 0.024)}px ${FONT_HEAD}`;
    ctx.fillText(locked ? 'LOCKED IN' : hint, x + panelW / 2, y + panelH * 0.92);
  }

  /** Draw a fighter figure at an absolute canvas point (used by portraits). */
  function drawFighterAt(f, cx, gy) {
    const h = f.size.h * H;
    const scale = h / 190;
    ctx.save();
    ctx.translate(cx, gy);
    ctx.scale(f.facing, 1);
    ctx.scale(scale, scale);
    const bob = Math.sin(time * 3) * 2;
    ctx.translate(0, bob);
    // Reuse the body drawing by calling the shared painter with a local origin.
    drawFigure(f, time);
    ctx.restore();
  }

  /** The shared vector figure, drawn at the current origin, facing right. */
  function drawFigure(f, t) {
    const def = f.def;
    const crouch = f.state === 'crouch' || f.state === 'block' ? 22 : 0;
    const lean = f.state === 'hit' ? -0.28 : f.state === 'blockstun' ? -0.12
      : f.state === 'walk' ? 0.08 : f.state === 'win' ? -0.08 : 0;
    ctx.translate(0, -crouch);
    ctx.rotate(lean);
    const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    const heavyKick = f.state === 'heavy' && f.attackActive();
    const punchExt = (f.state === 'jab' || (f.state === 'special' && f.attackActive() && f.def.special.kind !== 'rush')) && f.attackActive() ? 1 : 0;
    const rushPose = f.state === 'special' && f.def.special.kind === 'rush' && f.attackActive();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-14, -62, 12, 62 + (heavyKick ? 0 : legSwing * 0.3));
    if (heavyKick) {
      // Extended kick leg, horizontal and bright so it reads at a glance.
      ctx.save();
      ctx.translate(0, -58);
      ctx.rotate(-1.35);
      ctx.strokeStyle = def.accent;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 62, -0.5, 0.35);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = def.body;
      ctx.fillRect(0, -7, 74, 14);
      ctx.fillStyle = def.accent;
      ctx.fillRect(66, -9, 13, 18);
      ctx.restore();
    } else {
      ctx.fillRect(2, -62, 12, 62 - (legSwing * 0.3));
    }
    ctx.fillStyle = '#1c1420';
    ctx.fillRect(-16, -6, 16, 7);
    ctx.fillRect(2, -6, 16, 7);
    ctx.fillStyle = f.flash > 0 ? '#ffffff' : def.body;
    ctx.beginPath();
    ctx.moveTo(-20, -62);
    ctx.lineTo(20, -62);
    ctx.lineTo(16, -118);
    ctx.lineTo(-16, -118);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-20, -70, 40, 7);
    ctx.fillStyle = def.light;
    ctx.fillRect(-8, -112, 16, 10);
    ctx.strokeStyle = f.flash > 0 ? '#ffffff' : def.dark;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -108);
    ctx.lineTo(-24, -78 + Math.sin(t * 2) * 2);
    ctx.stroke();
    ctx.strokeStyle = f.flash > 0 ? '#ffffff' : def.body;
    ctx.lineWidth = 10;
    if (f.state === 'win') {
      ctx.beginPath();
      ctx.moveTo(12, -108);
      ctx.lineTo(26, -158);
      ctx.stroke();
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(27, -162, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.state === 'block' || f.state === 'blockstun') {
      ctx.beginPath();
      ctx.moveTo(12, -108);
      ctx.lineTo(34, -96);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -106);
      ctx.lineTo(30, -112);
      ctx.stroke();
    } else if (punchExt) {
      ctx.beginPath();
      ctx.moveTo(12, -106);
      ctx.lineTo(58, -102);
      ctx.stroke();
      ctx.fillStyle = def.skin;
      ctx.beginPath();
      ctx.arc(62, -102, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (rushPose) {
      ctx.beginPath();
      ctx.moveTo(12, -106);
      ctx.lineTo(44, -118);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(12, -108);
      ctx.lineTo(26, -80 + Math.sin(t * 2 + 1) * 2);
      ctx.stroke();
    }
    ctx.fillStyle = f.flash > 0 ? '#ffffff' : def.skin;
    ctx.beginPath();
    ctx.arc(2, -136, 17, 0, Math.PI * 2);
    ctx.fill();
    drawHeadgear(def, f);
    ctx.fillStyle = '#14101c';
    ctx.fillRect(10, -140, 4, 4);
    if (def.id === 'vex') {
      ctx.strokeStyle = def.light;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-12, -126);
      ctx.quadraticCurveTo(-34, -118 + Math.sin(t * 5) * 5, -52, -124 + Math.sin(t * 5 + 1) * 7);
      ctx.stroke();
    }
    if (def.id === 'nyx') {
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.moveTo(-20, -62);
      ctx.lineTo(-26, -20);
      ctx.lineTo(22, -20);
      ctx.lineTo(20, -62);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWorld(world, withHUD) {
    drawStage(world);
    drawProjectiles(world);
    // Far fighter first so the near one overlaps.
    const [f1, f2] = world.fighters;
    const order = f1.x < f2.x ? [f1, f2] : [f2, f1];
    for (const f of order) drawFighterFull(f);
    drawParticles(world.fx);
    if (withHUD) drawHUD(world);
  }

  /** Full fighter draw: shadow, figure (via drawFigure) and KO pose. */
  function drawFighterFull(f) {
    const h = f.size.h * H;
    const x = px(f.x);
    const y = py(f.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, groundY() + 6, h * 0.28, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    if (f.state === 'ko') {
      ctx.translate(0, -h * 0.08);
      ctx.rotate(f.facing * Math.PI * 0.5 * 0.94);
      ctx.translate(0, -h * 0.5);
      ctx.scale(f.facing, 1);
      ctx.scale(h / 190, h / 190);
      drawFigure(f, time);
    } else {
      ctx.scale(f.facing, 1);
      ctx.scale(h / 190, h / 190);
      const bob = f.state === 'idle' ? Math.sin(time * 3 + f.x * 20) * 2 : 0;
      const jumpBend = f.state === 'jump' ? -6 : 0;
      ctx.translate(0, bob + jumpBend);
      drawFigure(f, time);
    }
    ctx.restore();
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, W, H);
    banner('PAUSED', 'Press P or Escape to keep fighting', '#ffffff');
  }

  function drawRoundEnd(world, ui) {
    drawWorld(world, true);
    if (world.announcement) banner(world.announcement.text, world.announcement.sub, world.announcement.color);
  }

  function drawOver(world, ui) {
    drawWorld(world, true);
    ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
    ctx.fillRect(0, 0, W, H);
    const winner = ui.winner;
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(H * 0.10)}px ${FONT_HEAD}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(`${winner.def.name} WINS!`, W / 2, H * 0.38);
    ctx.fillStyle = winner.def.accent;
    ctx.fillText(`${winner.def.name} WINS!`, W / 2, H * 0.38);
    ctx.font = `900 ${Math.round(H * 0.03)}px ${FONT_HEAD}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${winner.def.title.toUpperCase()} TAKES THE ROOFTOP  ·  ${world.fighters[0].roundsWon} – ${world.fighters[1].roundsWon}`, W / 2, H * 0.47);
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 3);
    ctx.font = `900 ${Math.round(H * 0.032)}px ${FONT_HEAD}`;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('PRESS ENTER FOR A REMATCH', W / 2, H * 0.60);
    ctx.globalAlpha = 1;
    ctx.font = `${Math.round(H * 0.022)}px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('P1: WASD + F/G/H   ·   P2: Arrows + , . /', W / 2, H * 0.68);
  }

  return {
    draw(world, screen, ui) {
      time = world.time;
      ctx.clearRect(0, 0, W, H);
      // Screen shake.
      ctx.save();
      if (world.shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
      }
      if (screen === SCREEN_TITLE) drawTitle(world, ui);
      else if (screen === SCREEN_SELECT) drawSelect(world, ui);
      else if (screen === SCREEN_PAUSED) {
        drawWorld(world, true);
        drawPaused();
      } else if (screen === SCREEN_ROUND_END) drawRoundEnd(world, ui);
      else if (screen === SCREEN_OVER) drawOver(world, ui);
      else {
        drawWorld(world, true);
        if (world.announcement) banner(world.announcement.text, world.announcement.sub, world.announcement.color);
      }
      ctx.restore();
    },
    resize,
  };
}

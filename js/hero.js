// The swordsman, after 劍氣 Sword Qi (C:\SwordQi js/main.js, commit cfc1b16): Moonshadow's gothic hero with his low-held
// sword taken out of the idle frames (tools/build_shoulder.py), the arm, fist and blade drawn in code so the blade can
// rest on his shoulder, stand planted in the earth, or swing between the two. His other moves are the hero sheet's own
// animations (attack, run, jump, jump-attack, crouch).
import { IMG, drawSpr } from './art.js';
import { GROUND, clamp, lerp, ease, px, crescent, shadow } from './fx.js';

export const SH = -Math.PI + 0.3;                      // the blade lying back over his shoulder, tip up a little
export const SH2 = SH + 2 * Math.PI;                    // the same, unwrapped (for swinging up from the ground)
export const UP = Math.PI / 2;                          // pointing down into the earth
export const PLANT = [25, 21], DRAWN = [26, 7], REST = [24, 11];   // fist positions relative to his sprite's top-left
const FIST = [[0, 0], [1, -1], [0, 0], [0, 0]];         // per idle frame: his fist (and shoulder) moving as he breathes
const HEADO = [[0, 0], [1, -1], [0, 0], [1, 1]];        // and his head

export function drawBlade(g, fx, fy, ang, alpha = 1, shine = -1, color = null, Ln = 34) {
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  g.globalAlpha = alpha;
  for (let s = 3; s <= Ln; s += 0.5) {
    const x = fx + dx * s, y = fy + dy * s, lit = shine >= 0 && Math.abs(s - lerp(3, Ln, shine)) < 2.5;
    px(g, x, y, color || (lit ? '#ffffff' : '#e2eaf6'));
    if (s < Ln - 4) px(g, x + nx, y + ny, color || (lit ? '#dff0ff' : '#76839e'));
  }
  for (let k = -2; k <= 2; k += 0.5) px(g, fx + dx * 2 + nx * k, fy + dy * 2 + ny * k, color || '#ffcc61');
  for (let s = -4; s <= 1; s += 0.5) px(g, fx + dx * s, fy + dy * s, color || (s < -3 ? '#ffcc61' : '#3a1410'));
  g.globalAlpha = 1;
}
// his front arm: shoulder to elbow, elbow to fist. Low (on a planted hilt) it hangs nearly straight; raised it bends.
function drawArm(g, bx, by, fx, fy, sil) {
  const D = sil ? '#000' : '#130a1b', B = sil ? '#000' : '#983e1d', S = sil ? '#000' : '#671915', O = sil ? '#000' : '#bc6c17';
  const sx = bx + 21, sy = by + 15, bend = clamp((by + 18 - fy) / 6);
  const ex = lerp((sx + fx) / 2 + 1, bx + 25 + (fx - bx - 24) * 0.5, bend), ey = lerp((sy + fy) / 2 + 1, Math.min(by + 21, fy + 8), bend);
  for (let k = 0; k <= 1; k += 0.1) {
    const x = lerp(sx, ex, k), y = lerp(sy, ey, k);
    px(g, x, y, D); px(g, x + 1, y, D); px(g, x - 1, y + 1, D); px(g, x + 2, y, sil ? '#000' : '#3b2a4e');
  }
  for (let k = 0; k <= 1; k += 0.1) { const x = lerp(ex, fx + 1, k), y = lerp(ey, fy + 2, k); px(g, x, y, S); px(g, x + 1, y, B); px(g, x + 2, y, S); }
  px(g, ex + 1, ey - 1, O);
}
function drawFist(g, fx, fy, sil) {
  const B = sil ? '#000' : '#983e1d', S = sil ? '#000' : '#671915', O = sil ? '#000' : '#bc6c17', H = sil ? '#000' : '#e1924d', x = Math.round(fx), y = Math.round(fy);
  g.fillStyle = S; g.fillRect(x - 2, y - 2, 5, 5); g.fillStyle = B; g.fillRect(x - 1, y - 1, 3, 3);
  g.fillStyle = H; g.fillRect(x - 1, y - 1, 3, 1); g.fillStyle = O; g.fillRect(x - 1, y, 1, 1);
}

// ---- poses
// the strike, as in Sword Qi: the blade lifts off the shoulder, the attack frames (the third with the glowing arc), a held
// follow-through, the recovery frames and the blade swung back onto the shoulder. ts: when the attack frames begin.
export function swing(w, ts, hold, frame, fist = REST) {
  if (w < ts - 0.25) return null;
  if (w < ts) return { kind: 'shoulder', frame, fist, ang: SH + ease((w - ts + 0.25) / 0.25) * 0.35 };
  const d = w - ts;
  if (d < 0.08) return { kind: 'attack', i: 0 };
  if (d < 0.15) return { kind: 'attack', i: 1 };
  if (d < 0.22) return { kind: 'attack', i: 2, smear: true };
  if (d < 0.22 + hold) return { kind: 'attack', i: 3 };
  const e = d - 0.22 - hold;
  if (e < 0.08) return { kind: 'attack', i: 4 };
  if (e < 0.15) return { kind: 'attack', i: 5 };
  if (e < 0.43) { const k = ease((e - 0.15) / 0.28); return { kind: 'shoulder', frame, fist, ang: lerp(0.15, SH, k), trail: true, k }; }
  return { kind: 'shoulder', frame, fist, ang: SH, settled: true };
}
export const restPose = (frame, extra = {}) => Object.assign({ kind: 'shoulder', frame, fist: REST, ang: SH }, extra);

// draw him with his feet at (x, gy). pose: shoulder (code-drawn arm and blade), attack (sheet, with the arc), or any other
// sheet animation { kind: 'anim', name, i }. o: { sil, shine (0..1 along the blade, or -1), eye (0..1), star }
export function drawHero(g, x, gy, p, o = {}) {
  const sil = !!o.sil;
  if (p.kind === 'attack') {
    if (!sil) shadow(g, x + (p.i >= 2 ? 4 : 1), p.i >= 2 ? 30 : 20, 0.45, gy);
    g.save(); if (p.flip) { g.translate(2 * x, 0); g.scale(-1, 1); }
    drawSpr(g, 'hero', 'attack', p.i, x, gy);
    if (p.smear && !sil) {
      g.globalCompositeOperation = 'lighter';
      crescent(g, x + 4, gy - 22, 30, 9, -0.12, '#4a90ff', 0.45, 0.7);
      crescent(g, x + 4, gy - 22, 29, 5, -0.12, '#bfe2ff', 0.8, 0.7);
      g.globalCompositeOperation = 'source-over';
      crescent(g, x + 4, gy - 22, 29, 2, -0.12, '#ffffff', 1, 0.7);
    }
    g.restore();
    return;
  }
  if (p.kind === 'anim') {
    if (!sil && !p.air) shadow(g, x, 22, 0.45, gy);
    drawSpr(g, 'hero', p.name, p.i, x, p.y != null ? p.y : gy, !!p.flip);
    return;
  }
  const f = p.frame, bx = Math.round(x) - 12, by = gy - 43, [fx0, fy0] = FIST[f], [hx, hy] = HEADO[f];
  const fist = p.fist || REST, fx = bx + fist[0] + fx0, fy = by + fist[1] + fy0;
  if (!sil) shadow(g, x + 1, 20, 0.45, gy);
  g.save();
  if (p.flip) { g.translate(2 * (bx + 15), 0); g.scale(-1, 1); }   // mirrored about his middle: his back to the enemy
  g.drawImage(IMG.shoulder, f * 30, 0, 30, 43, bx, by, 30, 43);
  drawArm(g, bx + fx0, by + fy0, fx, fy, sil);
  if (p.trail && !sil) for (let j = 4; j >= 1; j--) drawBlade(g, fx, fy, lerp(0.15, SH, ease(p.k - j * 0.07)), 0.18 * (5 - j) / 4, -1, '#a8d4ff');
  if (p.swing > 0.05 && p.swing < 0.95 && !sil) for (let j = 3; j >= 1; j--) drawBlade(g, fx, fy, p.ang - j * 0.22, 0.12 * (4 - j), -1, '#a8d4ff');
  const shine = o.shine == null ? -1 : o.shine;
  g.save(); g.beginPath(); g.rect(-1000, -1000, 4000, 1000 + gy + 1); g.clip();   // the point, while planted, is in the earth
  drawBlade(g, fx, fy, p.ang, 1, shine, sil ? '#000' : null);
  g.restore();
  if (p.ang === UP && !sil) { px(g, fx, gy, '#2a2a36'); px(g, fx - 2, gy, '#2a2a36'); px(g, fx + 2, gy, '#2a2a36'); }
  g.drawImage(IMG.shoulder, f * 30 + 11, 0, 10, 12 + hy, bx + 11, by, 10, 12 + hy);  // the face over the blade
  drawFist(g, fx, fy, sil);
  if (!sil && o.eye > 0) { // his eye flashes red before a cut
    const k = o.eye, ex = bx + 16 + hx, ey = by + 9 + hy;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = k;
    g.fillStyle = '#ff3040'; g.fillRect(ex - 1, ey, 3, 1); g.fillRect(ex, ey - 1, 1, 3);
    g.fillStyle = 'rgba(255,40,60,0.5)'; g.fillRect(ex - 3, ey, 7, 1);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  if (!sil && o.star && shine >= 0) { // a star on the blade tip
    const k = Math.sin(shine * Math.PI), tx = fx + Math.cos(p.ang) * 34, ty = fy + Math.sin(p.ang) * 34, r = Math.round(1 + k * 4);
    g.globalAlpha = k; g.fillStyle = '#ffffff';
    g.fillRect(Math.round(tx) - r, Math.round(ty), 2 * r + 1, 1); g.fillRect(Math.round(tx), Math.round(ty) - r, 1, 2 * r + 1);
    g.globalAlpha = 1;
  }
  g.restore();
  if (p.turn && !sil) { // the spin: a few streaks of his cloak
    g.globalAlpha = 0.5; g.fillStyle = '#ed053e';
    for (let i = 0; i < 4; i++) g.fillRect(bx - 4 + i * 2, by + 16 + i * 5, 10 + i * 3, 1);
    g.globalAlpha = 1;
  }
}
// where the blade's tip is in a shoulder pose (for glints)
export const eyeFlash = (w, t0, d = 0.42) => (w >= t0 && w < t0 + d ? Math.sin(clamp((w - t0) / d) * Math.PI) : 0);
export const shineAt = (t, list, d = 0.4) => { for (const s of list) if (t >= s && t < s + d) return (t - s) / d; return -1; };

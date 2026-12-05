// Shared drawing helpers: whole-pixel lines, crescents, shadows, tiling, seeded particles, and the "shatter" that cuts a
// sprite in two and lets it come apart into pixels. Everything is a pure function of the times passed in, so any moment
// can be redrawn exactly (window.__eb.seek(t)).
export const VW = 320, VH = 180, M = 10, GROUND = 150;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => 1 - Math.pow(1 - clamp(k), 3);
export const easeIn = (k) => Math.pow(clamp(k), 2);
export const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// a bump that rises over [a, a+r], holds, and falls over [b-r, b]
export const window01 = (t, a, b, r = 0.3) => clamp((t - a) / r) * (1 - clamp((t - (b - r)) / r));

export function px(g, x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
export function pline(g, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  g.fillStyle = c;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let n = 0; n < 900; n++) { g.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
// a crescent of whole pixels: the part of a circle of radius R not covered by the same circle moved back by th, facing ang
export function crescent(g, cx, cy, R, th, ang, color, alpha, squash = 0.8) {
  const ca = Math.cos(ang), sa = Math.sin(ang), B = Math.ceil(R + 2), X = Math.round(cx), Y = Math.round(cy);
  g.fillStyle = color; g.globalAlpha = alpha;
  for (let y = -B; y <= B; y++) {
    let run = null;
    for (let x = -B; x <= B + 1; x++) {
      const u = x * ca + y * sa, v = (-x * sa + y * ca) * squash;
      const inside = x <= B && u * u + v * v <= R * R && (u + th) * (u + th) + v * v > R * R;
      if (inside && run === null) run = x;
      if (!inside && run !== null) { g.fillRect(X + run, Y + y, x - run, 1); run = null; }
    }
  }
  g.globalAlpha = 1;
}
// a glowing crescent (sword-qi or the arc of a cut), bright core over blue light
export function qiCrescent(g, x, y, R, ang, fade, squash = 0.8, hue = 'blue') {
  const C = hue === 'red' ? ['#ff2a40', '#ffb0a0'] : ['#2a64ff', '#8cc8ff'];
  g.globalCompositeOperation = 'lighter';
  crescent(g, x, y, R + 2, 11, ang, C[0], 0.45 * fade, squash);
  crescent(g, x, y, R + 1, 7, ang, C[1], 0.8 * fade, squash);
  g.globalCompositeOperation = 'source-over';
  crescent(g, x, y, R, 3, ang, '#ffffff', fade, squash);
}
export function shadow(g, x, w, a = 0.45, gy = GROUND) {
  g.fillStyle = `rgba(0,0,6,${a})`;
  g.fillRect(Math.round(x - w / 2), gy - 1, Math.round(w), 2);
  g.fillRect(Math.round(x - w / 2 + 2), gy - 2, Math.round(w - 4), 1); g.fillRect(Math.round(x - w / 2 + 2), gy + 1, Math.round(w - 4), 1);
}
export function tileX(g, img, x0, y, from = -M, to = VW + M) {
  const w = img.width; let x = ((x0 - from) % w + w) % w + from - w;
  for (; x < to; x += w) g.drawImage(img, Math.round(x), Math.round(y));
}

// ---- seeded particles (each a pure function of its age)
// a short dark-red pixel spray (small, stylised) thrown from (x, y) in direction dir (+1 right / -1 left)
export function spray(g, age, x, y, dir = 1, n = 14, seed = 0, gy = GROUND) {
  if (age < 0) return;
  for (let i = 0; i < n; i++) {
    const ts = i * 0.02, a = age - ts; if (a < 0) continue;
    const vx = dir * (6 + rnd(i + seed) * 44), vy = -40 - rnd(i + seed + 9) * 60, gg = 420, floor = gy - 1 + (i % 3);
    let X = x + (rnd(i + seed + 3) - 0.5) * 3 + vx * a, Y = y + vy * a + 0.5 * gg * a * a, landed = false;
    if (Y >= floor) {
      const tl = (-vy + Math.sqrt(vy * vy + 2 * gg * Math.max(0, floor - y))) / gg; X = x + vx * tl; Y = floor; landed = true;
      if (a > tl + 3) continue;
    }
    g.globalAlpha = landed ? 0.75 : 1; px(g, X, Y, i % 3 === 0 ? '#9a1622' : landed ? '#3e0810' : '#6a0c18');
  }
  g.globalAlpha = 1;
}
export function sparks(g, age, x, y, n = 16, seed = 0, life = 0.45, cols = ['#ffffff', '#ffe28a', '#ffb040']) {
  if (age < 0 || age > life + 0.3) return;
  for (let i = 0; i < n; i++) {
    const l = life * (0.5 + rnd(i + seed) * 0.5); if (age > l) continue;
    const an = rnd(i + seed + 1) * Math.PI * 2, sp = 50 + rnd(i + seed + 2) * 110;
    const X = x + Math.cos(an) * sp * age, Y = y + Math.sin(an) * sp * age + 120 * age * age;
    g.globalAlpha = 1 - age / l; px(g, X, Y, cols[i % cols.length]);
    if (age < 0.12) px(g, X - Math.cos(an) * 2, Y - Math.sin(an) * 2, cols[0]);
  }
  g.globalAlpha = 1;
}
export function dust(g, age, x, n = 22, spread = 36, col = '#7d8fa8', gy = GROUND) {
  if (age < 0 || age > 1.2) return;
  for (let i = 0; i < n; i++) {
    const dir = i % 2 ? 1 : -1, sp = 10 + rnd(i + 40) * 30;
    const X = x + (rnd(i + 41) - 0.5) * spread + dir * sp * age * (1 - age * 0.4), Y = gy - 1 - rnd(i + 42) * 4 - age * (6 + rnd(i + 43) * 8);
    g.globalAlpha = 0.55 * (1 - age / 1.2); px(g, X, Y, col);
  }
  g.globalAlpha = 1;
}
export function speedLines(g, k, cx, cy, color, seed = 200) {
  if (k <= 0) return;
  g.globalAlpha = 0.6 * k;
  for (let i = 0; i < 26; i++) {
    const an = rnd(i + seed) * Math.PI * 2, r0 = 26 + rnd(i + seed + 1) * 30 + (1 - k) * 20;
    pline(g, cx + Math.cos(an) * r0, cy + Math.sin(an) * r0, cx + Math.cos(an) * 260, cy + Math.sin(an) * 260, color);
  }
  g.globalAlpha = 1;
}
// drifting motes / fireflies
export function motes(g, a, n = 30, cols = ['#cfe0ff', '#ffc58a'], y0 = 30, h = 125) {
  for (let i = 0; i < n; i++) {
    const sp = 3 + rnd(i) * 7, x = ((rnd(i + 50) * 360 + a * sp) % 360) - 20, y = y0 + rnd(i + 90) * h - ((a * (1.5 + rnd(i + 7) * 2)) % 140) * 0.3 + Math.sin(a * 0.8 + i) * 3;
    g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(a * (0.7 + rnd(i + 3)) + i * 1.7)); px(g, x, y, i % 5 === 0 ? cols[1] : cols[0]);
  }
  g.globalAlpha = 1;
}

// ---- the shatter: a sprite frame cut along a line, the far piece sliding off, then both coming apart into pixels
const bodies = new WeakMap();
function bodyOf(cv) {
  let b = bodies.get(cv); if (b) return b;
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, list = [];
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) { const i = (y * cv.width + x) * 4; if (d[i + 3] > 20) list.push([x, y, d[i], d[i + 1], d[i + 2]]); }
  b = { w: cv.width, h: cv.height, list }; bodies.set(cv, b); return b;
}
let fxC = null, fxX = null, fxI = null;
// cv: the frame (already facing the right way); (ox, oy): its top-left in the world.
// o.n = [nx, ny] the cut's normal, o.c: the line is n.p = c (in frame pixels); the piece with n.p < c moves by o.sep * k.
// o.d: seconds since the pieces began to come apart (<0: whole), o.span: how long the dissolve runs through the body,
// o.drift: [vx, vy] of the freed pixels, o.ash: the colour they cool to, o.edge: 0..1 brightness of the cut line.
export function shatter(g, cv, ox, oy, o) {
  if (!fxC) { fxC = document.createElement('canvas'); fxC.width = VW + 2 * M; fxC.height = VH + 2 * M; fxX = fxC.getContext('2d'); fxI = fxX.createImageData(fxC.width, fxC.height); }
  const B = bodyOf(cv), D = fxI.data, W = fxC.width, H = fxC.height; D.fill(0);
  const [nx, ny] = o.n, k = o.k || 0, [sx, sy] = o.sep || [0, 0], back = o.back || 0.25, span = o.span || 1, drift = o.drift || [0, -20];
  const ash = o.ash || [40, 60, 110], edge = o.edge || 0, seed = o.seed || 1, d = o.d == null ? -1 : o.d, glow = o.glow || [255, 255, 255];
  const maxDist = Math.max(B.w, B.h);
  for (let j = 0; j < B.list.length; j++) {
    const p = B.list[j], s = p[0] * nx + p[1] * ny - o.c, far = s < 0;
    let x = ox + p[0] + (far ? sx * k : -sx * k * back), y = oy + p[1] + (far ? sy * k : -sy * k * back);
    let r = p[2], gg = p[3], b = p[4], a = 255;
    const th = (rnd(j * 0.37 + seed) * 0.65 + Math.min(1, Math.abs(s) / maxDist) * 0.35) * span;
    if (d >= th) {
      const age = d - th, life = 0.5 + rnd(j + seed * 3) * 0.7; if (age > life) continue;
      const f = age / life;
      x += (drift[0] + (rnd(j + 5) - 0.5) * 30) * age; y += (drift[1] + (rnd(j + 6) - 0.5) * 20) * age + (o.fall || 0) * age * age;
      r = lerp(r, ash[0], Math.min(1, f * 2)); gg = lerp(gg, ash[1], Math.min(1, f * 2)); b = lerp(b, ash[2], Math.min(1, f * 2)); a = 255 * (1 - f);
    } else if (edge > 0 && Math.abs(s) < 1.3) { r = lerp(r, glow[0], edge); gg = lerp(gg, glow[1], edge); b = lerp(b, glow[2], edge); }
    const X = Math.round(x) + M, Y = Math.round(y) + M; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const i = (Y * W + X) * 4; D[i] = r; D[i + 1] = gg; D[i + 2] = b; D[i + 3] = a;
  }
  fxX.putImageData(fxI, 0, 0);
  const t = g.getTransform(); g.save(); g.setTransform(t.a, 0, 0, t.d, t.e - M * t.a, t.f - M * t.d); g.drawImage(fxC, 0, 0); g.restore();
}

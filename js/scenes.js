// 恩怨刃 Enmity Blade — the seven scenes. Each is a pure function of its local time lt (seconds since the scene began):
// a world time w that stands still during hit-stops, a backdrop, the actors (drawn again as black silhouettes for the
// impact frames), the words, the camera, and the sound cues.
import { IMG, ART, SKEL, SKHEAD, SOLDIER_FRAME, drawSpr, frameAt, frameCanvas, canvas } from './art.js';
import { VW, VH, M, GROUND, clamp, lerp, ease, easeIn, rnd, px, pline, shadow, tileX, spray, sparks, dust, motes, qiCrescent, crescent, shatter, window01 } from './fx.js';
import { drawHero, drawBlade, swing, restPose, SH, SH2, UP, PLANT, DRAWN, REST, eyeFlash, shineAt } from './hero.js';
import { columns, banner, ledger, glyph, seal } from './text.js';
import * as AU from './audio.js';

// ---- time: stops are [world time, real seconds of stillness]
function timing(stops) {
  const W = (lt) => { let acc = 0; for (const [a, d] of stops) { const ra = a + acc; if (lt < ra) return lt - acc; if (lt < ra + d) return a; acc += d; } return lt - acc; };
  const RT = (w) => { let acc = 0; for (const [a, d] of stops) if (w > a) acc += d; return w + acc; };
  return { W, RT };
}
const frame6 = (a) => Math.floor(a * 6) % 4;         // the swordsman's breathing frame
const WIDE = { z: 1, fx: VW / 2, fy: VH / 2 };
function shots(list, lt) { for (const [a, b, z, fx, fy] of list) if (lt >= a && lt < b) return { z, fx: typeof fx === 'function' ? fx(lt) : fx, fy }; return WIDE; }
function keys(list, t) { // piecewise-linear [[t, v], ...]
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, va] = list[i - 1], [b, vb] = list[i]; return lerp(va, vb, (t - a) / (b - a)); }
  return list[list.length - 1][1];
}
const decay = (t, t0, d, amp) => (t >= t0 && t < t0 + d ? amp * Math.pow(1 - (t - t0) / d, 2) : 0);

// an offscreen layer for silhouettes drawn inside the scene (the prologue's five shadows)
const silC = canvas(VW + 2 * M, VH + 2 * M), S = silC.getContext('2d');
function silhouette(g, color, fn) {
  S.setTransform(1, 0, 0, 1, 0, 0); S.clearRect(0, 0, silC.width, silC.height); S.setTransform(1, 0, 0, 1, M, M); fn(S);
  S.setTransform(1, 0, 0, 1, 0, 0); S.globalCompositeOperation = 'source-in'; S.fillStyle = color; S.fillRect(0, 0, silC.width, silC.height); S.globalCompositeOperation = 'source-over';
  g.drawImage(silC, -M, -M);
}

// the skeleton's strike frame without its white swoosh (the swordsman's blade stops it)
let swooshless = null;
function noSwoosh(cv) {
  if (swooshless) return swooshless;
  const c = canvas(cv.width, cv.height), x = c.getContext('2d'); x.drawImage(cv, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) if (p[i] > 225 && p[i + 1] > 225 && p[i + 2] > 225) p[i + 3] = 0;
  x.putImageData(d, 0, 0); return (swooshless = c);
}

// ---- weather and light
function rain(g, a, n = 150, wind = -0.18, alpha = 0.55) {
  g.fillStyle = '#9fb4d4';
  for (let i = 0; i < n; i++) {
    const sp = 240 + rnd(i + 3) * 120, len = 5 + Math.floor(rnd(i + 4) * 5), y = ((rnd(i + 5) * 240 + a * sp) % 240) - 40, x = ((rnd(i + 6) * 380 + y * -wind * 1) % 380) - 30;
    g.globalAlpha = alpha * (0.5 + rnd(i + 7) * 0.5);
    for (let k = 0; k < len; k++) g.fillRect(Math.round(x - wind * k), Math.round(y + k), 1, 1);
  }
  for (let i = 0; i < 40; i++) { // splashes on the ground
    const per = 0.5 + rnd(i + 80) * 0.5, ph = ((a + rnd(i + 81) * per) % per) / per, x = Math.round(rnd(i + 82) * 340 - 10 + Math.floor((a + rnd(i + 81) * per) / per) * 37) % 340 - 10;
    if (ph > 0.3) continue;
    const k = ph / 0.3, y = GROUND + 2 + (i % 4) * 2;
    g.globalAlpha = 0.6 * (1 - k); px(g, x - 1 - k * 2, y - 1 - k * 2, '#b8c8e0'); px(g, x + 1 + k * 2, y - 1 - k * 2, '#b8c8e0'); px(g, x, y, '#8aa0c0');
  }
  g.globalAlpha = 1;
}
function bolt(g, x0, seed, k) { // a branching lightning bolt from the clouds
  if (k <= 0) return;
  g.globalAlpha = k; let x = x0, y = -10;
  for (let i = 0; i < 14; i++) { const nx = x + (rnd(seed + i) - 0.5) * 18, ny = y + 6 + rnd(seed + i + 50) * 6; pline(g, x, y, nx, ny, '#eef4ff'); pline(g, x + 1, y, nx + 1, ny, '#8ab0ff'); if (i === 5 || i === 9) { let bx = nx, by = ny; for (let j = 0; j < 4; j++) { const cx = bx + 4 + rnd(seed + i * 9 + j) * 8, cy = by + 5; pline(g, bx, by, cx, cy, '#c8dcff'); bx = cx; by = cy; } } x = nx; y = ny; }
  g.globalAlpha = 1;
}
const flashOf = (lt, times) => { let f = 0; for (const t of times) { const d = lt - t; if (d >= 0 && d < 0.5) f = Math.max(f, d < 0.06 ? 1 : d < 0.12 ? 0.3 : d < 0.18 ? 0.85 : 0.85 * (1 - (d - 0.18) / 0.32)); } return f; };
function glow(g, x, y, r, col, a) {
  g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(x, y, 1, x, y, r); rg.addColorStop(0, col.replace('A', a)); rg.addColorStop(1, col.replace('A', 0));
  g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalCompositeOperation = 'source-over';
}

// a pixel fire: tongues that flicker as pure functions of time
function flames(g, x0, y0, a, seed, w = 12) {
  const C = ['#fff2b0', '#ffc040', '#ff7a1a', '#c02a0a'];
  for (let x = 0; x < w; x++) {
    const h = Math.max(0, 6 + 8 * Math.sin((x / w) * Math.PI) * (0.6 + 0.4 * Math.sin(a * (7 + rnd(seed + x) * 5) + x)) + rnd(seed * 7 + x + Math.floor(a * 12)) * 4);
    for (let y = 0; y < h; y++) { const k = y / h; g.globalAlpha = 1 - k * 0.6; px(g, x0 + x - w / 2, y0 - y, C[Math.min(3, Math.floor(k * 4 + (x % 2) * 0.3))]); }
  }
  g.globalAlpha = 1;
}

// ---- the hero's two-stage strike glints, the dash streak and afterimages
function streak(g, x0, x1, y, k, sil) {
  if (k <= 0) return;
  g.globalAlpha = sil ? 1 : k;
  g.fillStyle = sil ? '#000' : '#ffffff'; g.fillRect(Math.round(Math.min(x0, x1)), y, Math.round(Math.abs(x1 - x0)), 1);
  if (!sil) { g.globalAlpha = k * 0.5; g.fillStyle = '#8cc8ff'; g.fillRect(Math.round(Math.min(x0, x1)), y - 1, Math.round(Math.abs(x1 - x0)), 3); }
  g.globalAlpha = 1;
}
function afterimages(g, x0, x1, gy, k, n = 4) {
  if (k <= 0) return;
  for (let i = 1; i <= n; i++) { const x = lerp(x0, x1, i / (n + 1)); drawSpr(g, 'hero', 'run', (i * 3) % 12, x, gy, false, k * 0.3 * (i / n)); }
  g.globalAlpha = 1;
}
function cutGlint(g, x, y, k, len = 12, slope = -0.45, sil = false) { // a thin bright line across a body
  if (k <= 0) return;
  const L = Math.round(len * k); g.fillStyle = sil ? '#000' : '#ffffff';
  for (let i = 0; i < L; i++) g.fillRect(Math.round(x - len / 2 + i), Math.round(y + (i - len / 2) * slope), 1, 1);
}

// =====================================================================================================================
// 序幕　血夜 — the burning town, ten years ago
function prologue() {
  const { W, RT } = timing([]);
  const back = (g, lt, w, a) => {
    const pan = -lt * 1.2;
    g.drawImage(ART.fireSky, Math.round(-30 + pan * 0.3), -80);
    tileX(g, ART.smoke, -a * 6, -10); g.globalAlpha = 0.6; tileX(g, ART.smoke, 90 - a * 10, 20); g.globalAlpha = 1;
    const tx = Math.round(-40 + pan);
    g.drawImage(ART.fireTown, tx, -62);
    // flames along the roofs
    [[28, 52], [100, 46], [148, 82], [222, 98], [262, 142], [290, 126], [322, 146], [372, 120], [178, 104]].forEach(([x, y], i) => flames(g, tx + x, -62 + y, a, i, 10 + (i % 3) * 4));
    // the fire's light, breathing
    const fl = 0.55 + 0.25 * Math.sin(a * 7.3) * Math.sin(a * 3.1 + 1);
    g.globalCompositeOperation = 'lighter';
    const lg = g.createLinearGradient(0, VH, 0, 40); lg.addColorStop(0, `rgba(255,90,20,${0.35 * fl})`); lg.addColorStop(1, 'rgba(255,60,10,0)');
    g.fillStyle = lg; g.fillRect(-M, 30, VW + 2 * M, VH);
    g.globalCompositeOperation = 'source-over';
    // embers rising
    for (let i = 0; i < 60; i++) {
      const sp = 14 + rnd(i) * 26, y = VH + 10 - ((rnd(i + 1) * 220 + a * sp) % 220), x = (rnd(i + 2) * 360 + Math.sin(a * 1.3 + i) * 8 + a * 4) % 360 - 20;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(a * 5 + i); px(g, x, y, i % 3 ? '#ffb040' : '#ff5020');
    }
    g.globalAlpha = 1;
    // the ridge in front
    g.fillStyle = '#050102';
    g.beginPath(); g.moveTo(-M, GROUND - 2); for (let x = -M; x <= VW + M; x += 8) g.lineTo(x, GROUND - 2 + Math.sin(x * 0.05) * 3 + rnd(x) * 2); g.lineTo(VW + M, VH + M); g.lineTo(-M, VH + M); g.fill();
  };
  const actors = (g, lt, w, a, sil) => {
    const k = clamp((lt - 13.3) / 1.0); if (k <= 0) return;
    const fig = (G) => {
      drawSpr(G, 'demon', 'idle', frameAt('demon', 'idle', a), 165, GROUND - 14 + Math.sin(a * 2) * 2, true);
      drawSpr(G, 'skelL', 'idle', frameAt('skelL', 'idle', a), 64, GROUND, true);
      drawSpr(G, 'goblin', 'idle', frameAt('goblin', 'idle', a), 104, GROUND, true);
      drawSpr(G, 'skelwiz', 'idle', frameAt('skelwiz', 'idle', a), 222, GROUND);
      drawSpr(G, 'gnu', 'idle', frameAt('gnu', 'idle', a), 268, GROUND);
    };
    g.globalAlpha = k;
    g.save(); g.translate(0, -1); silhouette(g, '#ff6a20', fig); g.restore();   // a rim of firelight
    silhouette(g, '#000000', fig);
    // their eyes
    if (!sil) { g.globalAlpha = k * (0.6 + 0.4 * Math.sin(a * 3)); [[60, 108], [101, 120], [214, 96], [262, 76]].forEach(([x, y]) => { px(g, x, y, '#ff2030'); px(g, x + 2, y, '#ff2030'); }); }
    g.globalAlpha = 1;
  };
  return {
    num: '序幕', name: '血夜', short: '序', dur: 20.5, track: 'prologue', amb: 'fire', W, RT, back, actors,
    camera: (lt) => ({ z: 1, fx: VW / 2, fy: VH / 2 }),
    dark: (lt) => clamp((lt - 16.6) / 0.8),
    text(V, r, lt) {
      banner(V, r, lt, 3.0, 6.7, '十年前　月影城外', 0.5);
      banner(V, r, lt, 6.7, 10.2, '玄霜劍派　一夜覆滅', 0.5);
      banner(V, r, lt, 10.2, 13.4, '師父與滿門十三口　無一生還', 0.5);
      banner(V, r, lt, 13.4, 16.8, '那一夜　他記住了五個身影', 0.24);
      if (lt >= 16.8) { // the title
        const fade = 1 - clamp((lt - 20.0) / 0.5), cs = Math.round(r.h * 0.2), step = cs * 1.3, cx = r.x + r.w / 2, cy = r.y + r.h * 0.46;
        '恩怨刃'.split('').forEach((ch, i) => glyph(V, ch, cx + (i - 1) * step, cy, cs, clamp((lt - 17.0 - i * 0.35) / 0.32), fade));
        seal(V, cx + step * 1.85, cy + cs * 0.35, cs * 0.42, '蕭寒', (lt - 18.3) / 0.14, fade);
        const k2 = clamp((lt - 18.5) / 0.6) * fade;
        if (k2 > 0) { V.save(); V.globalAlpha = k2 * 0.85; V.fillStyle = '#c9b8a6'; V.textAlign = 'center'; V.textBaseline = 'middle'; V.font = `700 ${Math.round(r.h * 0.036)}px ${KAI_}`; V.fillText('月影城 II　武俠復仇短劇', cx, r.y + r.h * 0.72); V.restore(); }
      }
    },
    music: (lt) => keys([[0, 0.3], [3, 0.7], [16, 0.75], [17, 0.9], [19.6, 0.8], [20.5, 0]], lt),
    events: [[3.0, () => AU.drum(0.5)], [6.7, () => AU.crackle()], [10.2, () => AU.crackle()], [13.4, () => AU.drum(0.8)], [17.0, () => AU.drum(1)], [18.3, () => { AU.drum(0.5); AU.click(); }]],
  };
}

// =====================================================================================================================
// 第一幕　荒塚 — the skeleton blade 鬼刀 in the graveyard: a parry, a counter, his head off
function act1() {
  const HIT = 14.9, PARRY = 14.33, SEP = 15.9, FALL = 16.5, FALL_D = 0.27;
  const { W, RT } = timing([[PARRY, 0.25], [HIT, 0.42]]);
  const HX0 = 100, HX1 = 124, SX = 186;
  const heroX = (w) => (w < 14.72 ? HX0 : lerp(HX0, HX1, ease((w - 14.72) / 0.16)));
  // the head's flight, worked out once (as in Sword Qi): up and back, tumbling, two bounces, a roll
  const HEADPATH = [], BOUNCES = [];
  (function () {
    let x = SX - 6.5, y = GROUND - 46, vx = 52, vy = -150, r = 0, vr = 13; const dt = 1 / 240;
    for (let i = 0; i < 240 * 9; i++) {
      HEADPATH.push([x, y, r]); vy += 520 * dt; x += vx * dt; y += vy * dt; r += vr * dt;
      if (y > GROUND - 4) { y = GROUND - 4; if (vy > 45) { BOUNCES.push([i * dt, Math.min(1, vy / 300)]); vy = -vy * 0.36; vx *= 0.55; vr *= 0.45; } else { vy = 0; vx *= Math.pow(0.02, dt); vr = vx / 4.5; } }
    }
  })();
  const stagger = (w) => { const k = [[SEP, 0], [SEP + 0.12, 1], [SEP + 0.3, 2], [SEP + 0.45, 3], [SEP + 0.55, 2], [FALL, 3]]; for (let i = k.length - 1; i >= 0; i--) if (w >= k[i][0]) return k[i][1]; return 0; };
  const DEATH = { w: 56, h: 46, ax: 26, ay: 44 };
  const deathFrame = (w) => (w < SEP + 0.22 ? -1 : w < FALL ? 0 : Math.min(3, 1 + Math.floor((w - FALL) / 0.13)));
  function soldier(g, w, a, sil) {
    if (w < 6.0) { const x = lerp(300, SX + 24, clamp((w - 3) / 3)); if (!sil) shadow(g, x - 4, 22); drawSpr(g, 'skelL', 'walk', frameAt('skelL', 'walk', a), x, GROUND, true); return; }
    if (w < 13.3) { if (!sil) shadow(g, SX + 20, 22); drawSpr(g, 'skelL', 'idle', frameAt('skelL', 'idle', a), SX + 24, GROUND, true); return; }
    if (w < 13.9) { const x = lerp(SX + 24, SX - 12, (w - 13.3) / 0.6); if (!sil) shadow(g, x - 4, 22); drawSpr(g, 'skelL', 'walk', frameAt('skelL', 'walk', w - 13.3), x, GROUND, true); return; }
    if (w < PARRY + 0.01) { // his downswing, stopped dead on the swordsman's blade
      if (!sil) shadow(g, SX - 8, 26);
      const f = Math.min(6, Math.floor((w - 13.9) * 14));
      if (f < 6) { drawSpr(g, 'skelL', 'attack', f, SX - 12, GROUND, true); return; }
      const fc = frameCanvas('skelL', 'attack', 6, true, SX - 12); g.drawImage(noSwoosh(fc.cv), fc.ox, fc.oy); return;
    }
    if (w < 14.72) { const x = lerp(SX - 12, SX, ease((w - PARRY) / 0.3)); if (!sil) shadow(g, x - 4, 22); drawSpr(g, 'skelL', 'hurt', Math.min(3, Math.floor((w - PARRY) * 10)), x, GROUND, true); return; }
    if (w < SEP) {
      if (!sil) shadow(g, SX - 4, 22); drawSpr(g, 'skelL', 'idle', SOLDIER_FRAME, SX, GROUND, true);
      let k = 0; if (w === HIT) k = 1; else if (w >= SEP - 0.3) k = clamp((w - (SEP - 0.3)) / 0.25);
      if (k > 0) { const y = GROUND - 41, len = Math.round(13 * k); g.fillStyle = sil ? '#000' : '#fff'; for (let i = 0; i < len; i++) g.fillRect(SX - 14 + i, y + Math.round(i * -0.2) + 1, 1, 1); if (!sil && w !== HIT) { g.fillStyle = '#ff5060'; for (let i = 0; i < len; i += 2) g.fillRect(SX - 14 + i, y + Math.round(i * -0.2) + 2, 1, 1); } }
      return;
    }
    const bx = SX + stagger(w), f = deathFrame(w);
    if (!sil) shadow(g, bx - 4 - (f >= 2 ? 6 : 0), f >= 2 ? 34 : 22);
    g.save(); g.translate(Math.round(bx), GROUND); g.scale(-1, 1);
    if (f < 0) g.drawImage(ART.body, -SKEL.ax, -SKEL.h); else g.drawImage(IMG.skelDeath, f * DEATH.w, 0, DEATH.w, DEATH.h, -DEATH.ax, -DEATH.ay, DEATH.w, DEATH.h);
    g.restore();
  }
  function head(g, w, sil) {
    if (w < SEP) return;
    const [x, y, r] = HEADPATH[Math.min(HEADPATH.length - 1, Math.floor((w - SEP) * 240))];
    if (!sil) shadow(g, x, 7, 0.35);
    g.save(); g.translate(Math.round(x) + 0.5, Math.round(y)); g.rotate(Math.round(r / (Math.PI / 8)) * (Math.PI / 8)); g.scale(-1, 1); g.drawImage(ART.head, -5.5, -5); g.restore();
  }
  function heroPose(w, a) {
    const f = frame6(a);
    if (w < 14.2) return restPose(f);
    if (w < 14.82) { const k = ease((w - 14.2) / 0.1); return { kind: 'shoulder', frame: f, fist: [lerp(REST[0], 27, k), lerp(REST[1], 13, k)], ang: lerp(SH2, 2 * Math.PI - 1.15, k) }; }  // the guard: blade up before him
    return swing(w, 14.68, 1.7, f);
  }
  const back = (g, lt, w, a) => {
    g.drawImage(ART.sky, -34, -27);
    g.globalCompositeOperation = 'lighter';
    const rg = g.createRadialGradient(157, 37, 4, 157, 37, 70); rg.addColorStop(0, 'rgba(150,180,240,0.34)'); rg.addColorStop(0.35, 'rgba(70,95,160,0.14)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(87, -33, 140, 140); g.globalCompositeOperation = 'source-over';
    tileX(g, ART.mountains, -20, 60); tileX(g, ART.silhouette, 60, 34); tileX(g, ART.graves, -40, GROUND - 58); tileX(g, ART.ground, -8, GROUND - 5);
    g.fillStyle = '#020304'; g.fillRect(-M, GROUND + 34, VW + 2 * M, 30);
    motes(g, a * 0.6);
    spray(g, w - SEP, SX - 7, GROUND - 41, 1, 18, 0);
  };
  const actors = (g, lt, w, a, sil) => {
    soldier(g, w, a, sil); head(g, w, sil);
    drawHero(g, heroX(w), GROUND, heroPose(w, a), { sil, eye: eyeFlash(w, 13.75), shine: shineAt(lt, [10.6, 13.9]), star: true });
    if (!sil) sparks(g, lt - RT(PARRY), 124, 104, 26, 3, 0.55);
  };
  const front = (g, lt, w, a) => {
    dust(g, w - (FALL + FALL_D), SX - 8);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.32; tileX(g, ART.fog, -a * 9, 92); g.globalAlpha = 0.22; tileX(g, ART.fog, 70 - a * 15, 112);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  };
  return {
    num: '第一幕', name: '荒塚', short: '一', dur: 23, track: 'crypt', amb: 'wind', W, RT, back, actors, front, paid: 1, ledgerT: 18.6,
    impacts: [{ w: HIT, cx: SX - 7, cy: GROUND - 42, d: 0.42 }],
    camera: (lt) => shots([[6.1, 9.7, 2, 174, 117], [9.75, 13.1, 2, 130, 117]], lt),
    shake: (lt) => Math.max(decay(lt, RT(HIT), 0.75, 5), decay(lt, RT(PARRY), 0.3, 2.5), decay(lt, RT(FALL + FALL_D), 0.3, 2)),
    flash: (lt) => (lt >= RT(HIT) + 0.05 && lt < RT(HIT) + 0.32 ? 0.85 * (1 - (lt - RT(HIT) - 0.05) / 0.27) : 0),
    dark: (lt) => window01(lt, 6.0, 13.2, 0.5) * 0.4,
    text(V, r, lt) {
      columns(V, r, lt, { t0: 6.2, t1: 9.65, cols: ['十年了', '玄霜的餘孽', '竟還活著'], x: 0.40, who: '鬼刀', pal: 'foe' });
      columns(V, r, lt, { t0: 9.85, t1: 13.05, cols: ['我活著', '只為今夜'], x: 0.68, who: '蕭寒', rate: 0.26 });
    },
    music: (lt) => keys([[0, 0.25], [2.8, 0.55], [6, 0.35], [13.2, 0.3], [14.2, 0.08], [RT(SEP), 0.0], [17.2, 0.0], [18.4, 0.5], [22, 0.45], [23, 0]], lt),
    events: [
      [6.2, () => AU.say('十年了，玄霜的餘孽，竟還活著。', 'foe')], [9.85, () => AU.say('我活著，只為今夜。')],
      [13.3, () => AU.drum(0.8)], [13.75, () => AU.shing()], [13.9, () => AU.whoosh(0.3, 300, 1800, 0.4)],
      [RT(PARRY), () => AU.clang()], [RT(14.82), () => AU.whoosh(0.22, 400, 3200, 0.6)], [RT(HIT), () => AU.slash()],
      [RT(SEP - 0.3), () => AU.ting()], [RT(SEP), () => AU.pop()],
      ...BOUNCES.map(([b, v]) => [RT(SEP + b), () => AU.knock(0.15 + 0.35 * v)]),
      [RT(16.6 + 0.15), () => AU.whoosh(0.25, 500, 2200, 0.25)], [RT(16.6 + 0.43), () => AU.click()], [RT(FALL + FALL_D), () => AU.thud()],
    ],
  };
}

// =====================================================================================================================
// 第二幕　黑林 — the goblin band of 山魈 in the black forest: one draw, all of them
function act2() {
  const D = 12.75, HOLD = 1.55, K = D + 0.22 + HOLD + 0.43 - 0.22;   // the dash; the click of the blade back on his shoulder
  const { W, RT } = timing([[D, 0.35]]);
  const X = [170, 196, 222, 248, 274], DY = [1, -2, 2, -1, 0], HX = 70, HX2 = 290;
  const enterAt = (i) => 3.0 + 0.15 * i, chargeAt = (i) => 12.2 + 0.06 * i;
  const gobX = (i, w) => {
    if (w < enterAt(i) + 2) return X[i] + 150 * (1 - clamp((w - enterAt(i)) / 2));
    if (w < chargeAt(i)) return X[i];
    return X[i] - 75 * (Math.min(w, D) - chargeAt(i));
  };
  function goblin(g, i, w, a, sil) {
    const x = gobX(i, w), y = GROUND + DY[i];
    if (w >= K + 0.05 * i) { // falling
      const t = w - K - 0.05 * i, f = Math.min(3, Math.floor(t * 10)), xs = x - 8 * ease(t / 0.4);
      if (!sil) shadow(g, xs - 2, 24, 0.45, y);
      drawSpr(g, 'goblin', 'death', f, xs, y, true); return;
    }
    let anim = 'idle', f = frameAt('goblin', 'idle', a + i * 0.3);
    if (w < enterAt(i) + 2 || w >= chargeAt(i)) { anim = 'run'; f = frameAt('goblin', 'run', Math.min(w, D) + i * 0.2); }
    if (!sil) shadow(g, x - 2, 20, 0.45, y);
    drawSpr(g, 'goblin', anim, f, x, y, true);
    const tg = D + 0.5 + 0.13 * i; // the cut showing on each, one after another, while time stands still
    if (w > D && w < K) cutGlint(g, x - 2, y - 20, w >= tg ? clamp((w - tg) / 0.08) * (1 - clamp((w - tg - 0.3) / 0.3)) : 0, 14, -0.6, sil);
  }
  function hero(g, w, a, lt, sil) {
    const f = frame6(a);
    if (w < D) { drawHero(g, HX, GROUND, restPose(f), { sil, eye: eyeFlash(w, 12.25, 0.5), shine: shineAt(lt, [9.5, 12.25]), star: true }); return; }
    drawHero(g, HX2, GROUND, swing(w, D - 0.22, HOLD, f), { sil });
  }
  const back = (g, lt, w, a) => {
    const sg = g.createLinearGradient(0, 0, 0, GROUND); sg.addColorStop(0, '#02050a'); sg.addColorStop(1, '#0a1a20'); g.fillStyle = sg; g.fillRect(-M, -M, VW + 2 * M, GROUND + M);
    tileX(g, ART.fBack, -a * 1.5, GROUND - 150);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 + 0.15 * Math.sin(a * 0.7); tileX(g, ART.fLights, 20 - a * 1, GROUND - 160); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    tileX(g, ART.fMid, -a * 3, GROUND - 152);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3; tileX(g, ART.fFog, -a * 5, 96); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    tileX(g, ART.fFront, -40, GROUND - 156);
    g.fillStyle = '#010304'; g.fillRect(-M, GROUND - 1, VW + 2 * M, VH - GROUND + M + 1);
    for (let x = -M; x < VW + M; x += 2) { const h = 1 + Math.floor(rnd(x * 1.7) * 3); g.fillStyle = rnd(x + 3) > 0.7 ? '#183028' : '#0c1a16'; g.fillRect(x, GROUND - h, 1, h); }
    motes(g, a * 0.5, 22, ['#a8ffb8', '#e8ff90'], 50, 90);  // fireflies
    for (let i = 0; i < 5; i++) spray(g, w - K - 0.05 * i - 0.02, gobX(i, w) - 6, GROUND + DY[i] - 22, -1, 10, i * 31);
  };
  const actors = (g, lt, w, a, sil) => {
    const order = [0, 1, 2, 3, 4].sort((p, q) => DY[p] - DY[q]);
    for (const i of order) goblin(g, i, w, a, sil);
    if (w >= D - 0.02 && w < D + 0.3) { streak(g, HX, HX2 + 10, GROUND - 22, 1 - clamp((w - D) / 0.3), sil); if (!sil) afterimages(g, HX, HX2, GROUND, 1 - clamp((w - D) / 0.3), 5); }
    hero(g, w, a, lt, sil);
  };
  const front = (g, lt, w, a) => {
    for (let i = 0; i < 5; i++) dust(g, w - K - 0.05 * i - 0.35, gobX(i, w) - 12, 8, 20, '#4a6058', GROUND + DY[i]);
  };
  return {
    num: '第二幕', name: '黑林', short: '二', dur: 23, track: 'clash', amb: 'wind', W, RT, back, actors, front, paid: 2, ledgerT: 18.4,
    impacts: [{ w: D, cx: 180, cy: GROUND - 22, d: 0.35 }],
    camera: (lt) => shots([[5.7, 9.3, 2, 142, 117], [9.35, 12.0, 2, 99, 117]], lt),
    shake: (lt) => Math.max(decay(lt, RT(D), 0.6, 4), decay(lt, RT(K), 0.4, 2.5)),
    flash: (lt) => (lt >= RT(D) + 0.05 && lt < RT(D) + 0.3 ? 0.8 * (1 - (lt - RT(D) - 0.05) / 0.25) : 0),
    dark: (lt) => window01(lt, 5.6, 12.0, 0.5) * 0.4,
    text(V, r, lt) {
      columns(V, r, lt, { t0: 5.8, t1: 9.3, cols: ['就你一個人', '弟兄們', '剁了他'], x: 0.40, who: '山魈', pal: 'foe' });
      columns(V, r, lt, { t0: 9.45, t1: 12.0, cols: ['一起上吧'], x: 0.78, who: '蕭寒', rate: 0.3 });
    },
    music: (lt) => keys([[0, 0.2], [2.8, 0.45], [5.6, 0.3], [12.0, 0.4], [RT(D) - 0.05, 0.4], [RT(D), 0], [RT(K) + 0.6, 0], [RT(K) + 1.6, 0.5], [22, 0.45], [23, 0]], lt),
    events: [
      [3.0, () => AU.whoosh(0.5, 200, 800, 0.2)], [5.8, () => AU.say('就你一個人？弟兄們，剁了他！', 'foe')], [9.45, () => AU.say('一起上吧。')],
      [12.2, () => AU.drum(0.8)], [12.25, () => AU.shing()], [D - 0.05, () => AU.whoosh(0.18, 600, 5000, 0.7)], [RT(D), () => AU.slash()],
      ...[0, 1, 2, 3, 4].map((i) => [RT(D + 0.5 + 0.13 * i), () => AU.ting()]),
      [RT(D + HOLD + 0.15), () => AU.whoosh(0.25, 500, 2200, 0.25)], [RT(K), () => { AU.click(); AU.pop(); }],
      ...[0, 1, 2, 3, 4].map((i) => [RT(K + 0.05 * i + 0.35), () => AU.thud(0.4)]),
    ],
  };
}

// =====================================================================================================================
// 第三幕　夜雨 — 牛魔 in the rain-swept town: one pass, one cut
function act3() {
  const P = 14.66, SPLIT = 16.0;
  const { W, RT } = timing([[P, 0.5]]);
  const HX = 80, HX2 = 236, GX = 246;
  const LIGHTNING = [3.6, 12.6, 19.2];
  const gnuX = (w) => (w < 13.6 ? GX : w < 14.4 ? lerp(GX, GX - 40, (w - 13.6) / 0.8) : lerp(GX - 40, GX - 58, ease((Math.min(w, P) - 14.4) / 0.4)));
  const CUTN = (() => { const l = Math.hypot(0.5, 1); return [0.5 / l, 1 / l]; })();
  function gnu(g, w, a, sil) {
    const x = gnuX(w);
    if (w < 13.6) { if (!sil) shadow(g, x - 6, 40); drawSpr(g, 'gnu', 'idle', frameAt('gnu', 'idle', a), x); return; }
    if (w < 14.4) { if (!sil) shadow(g, x - 6, 40); drawSpr(g, 'gnu', 'walk', frameAt('gnu', 'walk', w - 13.6), x); return; }
    const f = Math.min(3, Math.floor((Math.min(w, P) - 14.4) * 12));
    if (w < SPLIT - 0.6 + 0.0001 || sil) {
      if (!sil) shadow(g, x - 6, 40); drawSpr(g, 'gnu', 'attack', f, x);
      if (w > P + 0.01 && w < SPLIT && !sil) cutGlintBody(g, x, w);
      return;
    }
    const fc = frameCanvas('gnu', 'attack', f, false, x), c = CUTN[0] * fc.w * 0.5 + CUTN[1] * fc.h * 0.5;
    if (w < SPLIT + 0.9) shadow(g, x - 6, 40 * (1 - clamp((w - SPLIT - 0.3) / 0.6)));
    shatter(g, fc.cv, fc.ox, fc.oy, { n: CUTN, c, k: ease((w - SPLIT) / 0.5), sep: [-12, 6], back: 0.1, d: w - SPLIT - 0.3, span: 1.0, drift: [-6, 30], fall: 50, ash: [40, 52, 80], edge: clamp((w - (SPLIT - 0.6)) / 0.4) * (1 - clamp((w - SPLIT) / 0.5)), glow: [255, 230, 230], seed: 3 });
  }
  function cutGlintBody(g, x, w) { // the line across him brightens just before he comes apart
    const k = clamp((w - (SPLIT - 0.6)) / 0.4); if (k <= 0) return;
    const fc = frameCanvas('gnu', 'attack', 3, false, x), cx = fc.ox + fc.w * 0.5, cy = fc.oy + fc.h * 0.5, L = 46 * k;
    g.globalAlpha = 0.9; pline(g, cx - L * CUTN[1] * 0.5 / 1, cy + L * CUTN[0] * 0.5, cx + L * CUTN[1] * 0.5, cy - L * CUTN[0] * 0.5, '#ffffff'); g.globalAlpha = 1;
  }
  function hero(g, w, a, lt, sil) {
    const f = frame6(a);
    if (w < 14.5) { drawHero(g, HX, GROUND, restPose(f), { sil, eye: eyeFlash(w, 14.05, 0.45), shine: shineAt(lt, [8.9, 12.65]), star: true }); return; }
    if (w < P) { const k = easeIn((w - 14.5) / (P - 14.5)), x = lerp(HX, HX2, k); drawHero(g, x, GROUND, { kind: 'anim', name: 'run', i: Math.floor(k * 6) + 3 }, { sil }); return; }
    drawHero(g, HX2, GROUND, swing(w, P - 0.22, 1.55, f), { sil });
  }
  const back = (g, lt, w, a) => {
    tileX(g, ART.ntSky, 0, -44);
    g.globalAlpha = 0.8; tileX(g, ART.ntClouds, -a * 4, -30); g.globalAlpha = 1;
    tileX(g, ART.ntMount, -a * 0.5, -36);
    const fl = flashOf(lt, LIGHTNING);
    for (const t of LIGHTNING) bolt(g, 60 + rnd(t) * 200, Math.floor(t * 10), lt >= t && lt < t + 0.25 ? (lt - t < 0.06 || (lt - t > 0.12 && lt - t < 0.2) ? 1 : 0.3) : 0);
    tileX(g, ART.ntFar, -20, GROUND - 92);
    tileX(g, ART.ntTown, -60, GROUND - 97);
    // the street: wet cobbles, the lamp and its pool of light
    g.fillStyle = '#04070c'; g.fillRect(-M, GROUND - 2, VW + 2 * M, VH - GROUND + M + 2);
    for (let row = 0; row < 5; row++) for (let x = -M + (row % 2) * 4; x < VW + M; x += 8) { g.fillStyle = rnd(x + row * 99) > 0.5 ? '#0c121c' : '#0a0f18'; g.fillRect(x, GROUND + row * 6, 6, 3); }
    g.drawImage(ART.cart, 248, GROUND - 73);
    g.drawImage(ART.lamp, 30, GROUND - 106);
    glow(g, 47, GROUND - 92, 26, 'rgba(255,190,100,A)', 0.4 + 0.05 * Math.sin(a * 9));
    g.globalAlpha = 0.25 + 0.05 * Math.sin(a * 3); g.fillStyle = '#ffb860'; for (let y = GROUND + 2; y < VH; y += 2) g.fillRect(44 + Math.round(Math.sin(y * 0.7 + a * 4)), y, 6, 1); g.globalAlpha = 1;  // its reflection
    if (fl > 0) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(150,170,220,${0.28 * fl})`; g.fillRect(-M, -M, VW + 2 * M, VH + 2 * M); g.globalCompositeOperation = 'source-over'; }
  };
  const actors = (g, lt, w, a, sil) => {
    gnu(g, w, a, sil);
    if (w >= P - 0.03 && w < P + 0.35) { streak(g, HX, HX2 + 6, GROUND - 24, 1 - clamp((w - P) / 0.35), sil); if (!sil) afterimages(g, HX, HX2, GROUND, 1 - clamp((w - P) / 0.35), 5); }
    hero(g, w, a, lt, sil);
  };
  const front = (g, lt, w, a) => { rain(g, a, 170, -0.22, 0.5); };
  return {
    num: '第三幕', name: '夜雨', short: '三', dur: 24, track: 'mirror', amb: 'rain', W, RT, back, actors, front, paid: 3, ledgerT: 18.9,
    impacts: [{ w: P, cx: 196, cy: GROUND - 40, d: 0.5 }],
    camera: (lt) => shots([[4.9, 8.75, 2, 210, 100], [8.8, 11.9, 2, 109, 117]], lt),
    shake: (lt) => Math.max(decay(lt, RT(P), 0.7, 5), decay(lt, 12.6, 0.5, 1.5), decay(lt, RT(SPLIT), 0.4, 2)),
    flash: (lt) => Math.max(lt >= RT(P) + 0.05 && lt < RT(P) + 0.3 ? 0.8 * (1 - (lt - RT(P) - 0.05) / 0.25) : 0, flashOf(lt, LIGHTNING) * 0.18),
    dark: (lt) => window01(lt, 4.8, 12.0, 0.5) * 0.35,
    text(V, r, lt) {
      columns(V, r, lt, { t0: 5.0, t1: 8.7, cols: ['那一夜的火', '是我親手點的'], x: 0.36, who: '牛魔', pal: 'foe' });
      columns(V, r, lt, { t0: 8.95, t1: 11.9, cols: ['那就', '拿命來還'], x: 0.80, who: '蕭寒', rate: 0.26 });
    },
    music: (lt) => keys([[0, 0.3], [2.8, 0.55], [5, 0.35], [12, 0.45], [14.3, 0.2], [RT(P), 0], [RT(SPLIT) + 0.8, 0], [RT(SPLIT) + 2, 0.5], [23, 0.45], [24, 0]], lt),
    events: [
      [3.6, () => AU.thunder(0.6)], [5.0, () => AU.say('那一夜的火，是我親手點的。', 'foe')], [8.95, () => AU.say('那就拿命來還。')],
      [12.6, () => AU.thunder(0.9)], [13.6, () => AU.drum(0.7)], [14.05, () => AU.shing()], [14.4, () => AU.whoosh(0.35, 200, 1200, 0.4)],
      [14.5, () => AU.whoosh(0.18, 600, 5000, 0.7)], [RT(P), () => AU.slash()], [RT(SPLIT - 0.6), () => AU.ting()],
      [RT(SPLIT), () => AU.thud(0.7)], [RT(P - 0.22 + 0.22 + 1.55 + 0.15), () => AU.whoosh(0.25, 500, 2200, 0.25)], [RT(P + 1.55 + 0.43), () => AU.click()],
      [19.2, () => AU.thunder(0.5)],
    ],
  };
}

// =====================================================================================================================
// 第四幕　古寺 — the bone monk 骨僧 in the chapel: his fire cut in two, then him
function act4() {
  const L = 13.23, C = 13.70, TS = 13.53, D = 14.95, DIE = 16.0;
  const { W, RT } = timing([[C, 0.2], [D, 0.4]]);
  const HX = 80, HX2 = 288, WX = 238;
  const FB0 = [WX - 36, GROUND - 40], FBV = -190, CUTX = FB0[0] + FBV * (C - L);
  const halves = [{ v: [-150, -90], hit: 0.47 }, { v: [-30, 120], hit: 0.32 }];
  const halfPos = (h, w) => [CUTX + h.v[0] * (w - C), FB0[1] + h.v[1] * (w - C)];
  function fireball(g, w, sil) {
    if (w < L) return;
    const f = Math.floor(w * 12) % 3;
    if (w < C) { const x = FB0[0] + FBV * (w - L), y = FB0[1]; if (!sil) glow(g, x, y, 14, 'rgba(255,120,30,A)', 0.5); g.drawImage(IMG.fireball, f * 26, 0, 26, 26, Math.round(x - 13), Math.round(y - 13), 26, 26); return; }
    halves.forEach((h, i) => {
      if (w > C + h.hit) return;
      const [x, y] = halfPos(h, w);
      g.save(); g.beginPath(); g.rect(x - 14, i ? y : y - 14, 28, 14); g.clip();
      g.drawImage(IMG.fireball, f * 26, 0, 26, 26, Math.round(x - 13), Math.round(y - 13 + (i ? 3 : -3)), 26, 26); g.restore();
    });
  }
  function bursts(g, w) {
    halves.forEach((h, i) => {
      const t = w - C - h.hit, [x, y] = halfPos(h, C + h.hit);
      if (i === 0) { if (t >= 0 && t <= 0.4) drawSpr(g, 'skelwiz', 'death', 3 + Math.min(5, Math.floor(t * 15)), x + 2, y + 33); }
      else sparks(g, t, x, GROUND - 1, 14, 21, 0.4, ['#ffd070', '#ff7020', '#ffffff']);   // the lower half dies out on the flagstones
    });
  }
  function wizard(g, w, a, sil) {
    if (w >= DIE) { const f = Math.floor((w - DIE) * 14); if (f < 9) drawSpr(g, 'skelwiz', 'death', f, WX); return; }
    if (!sil) shadow(g, WX - 2, 28);
    if (w >= 12.8 && w < 12.8 + 10 / 14) drawSpr(g, 'skelwiz', 'attack', Math.floor((w - 12.8) * 14), WX);
    else drawSpr(g, 'skelwiz', 'idle', w > D ? 2 : frameAt('skelwiz', 'idle', a), WX);
    if (w > D + 0.01) { const t0 = DIE - 0.5; cutGlint(g, WX, GROUND - 32, w >= t0 ? clamp((w - t0) / 0.2) : w < D + 0.05 ? 1 : 0, 22, -0.5, sil); }
  }
  function hero(g, w, a, lt, sil) {
    const f = frame6(a);
    if (w < D) {
      const p = swing(w, TS, 0.15, f) || restPose(f);
      drawHero(g, HX, GROUND, p.settled ? restPose(f) : p, { sil, eye: Math.max(eyeFlash(w, 13.1), eyeFlash(w, 14.5)), shine: shineAt(lt, [9.4, 14.55]), star: true });
      return;
    }
    drawHero(g, HX2, GROUND, swing(w, D - 0.22, 1.5, f), { sil });
  }
  const back = (g, lt, w, a) => {
    g.fillStyle = '#0d0b16'; g.fillRect(-M, -M, VW + 2 * M, VH + 2 * M);
    g.drawImage(ART.chColumn, -40, -30); g.drawImage(ART.chWindow, 88, -30); g.drawImage(ART.chAltar, 248, -30);
    // moonlight through the window, falling across the floor
    g.globalCompositeOperation = 'lighter';
    const sg = g.createLinearGradient(150, 30, 210, GROUND); sg.addColorStop(0, 'rgba(120,110,200,0.22)'); sg.addColorStop(1, 'rgba(120,110,200,0)');
    g.fillStyle = sg; g.beginPath(); g.moveTo(146, 20); g.lineTo(178, 20); g.lineTo(240, GROUND + 8); g.lineTo(176, GROUND + 8); g.fill();
    [[125, 86], [190, 86], [270, 90], [300, 90], [138, 140], [168, 142]].forEach(([x, y], i) => glow(g, x, y, 10, 'rgba(255,150,60,A)', 0.35 + 0.1 * Math.sin(a * 8 + i * 2)));
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#100e1a'; g.fillRect(-M, 158, VW + 2 * M, VH);
    g.fillStyle = '#17142a'; for (let x = -M; x < VW + M; x += 24) g.fillRect(x, 158, 1, 30); g.fillRect(-M, 158, VW + 2 * M, 1);
    motes(g, a * 0.4, 16, ['#c8c0ff', '#ffc890'], 20, 110);
  };
  const actors = (g, lt, w, a, sil) => {
    wizard(g, w, a, sil);
    if (w >= D - 0.02 && w < D + 0.3) { streak(g, HX, HX2 + 6, GROUND - 22, 1 - clamp((w - D) / 0.3), sil); if (!sil) afterimages(g, HX, HX2, GROUND, 1 - clamp((w - D) / 0.3), 5); }
    hero(g, w, a, lt, sil);
    fireball(g, w, sil);
    if (!sil) { bursts(g, w); sparks(g, w - C, CUTX, FB0[1], 20, 9, 0.4, ['#ffffff', '#ffd070', '#ff7020']); }
  };
  return {
    num: '第四幕', name: '古寺', short: '四', dur: 23.5, track: 'rites', amb: 'still', W, RT, back, actors, paid: 4, ledgerT: 18.6,
    impacts: [{ w: D, cx: 240, cy: GROUND - 30, d: 0.4 }],
    camera: (lt) => shots([[4.9, 8.9, 2, 212, 112], [8.95, 12.5, 2, 109, 117]], lt),
    shake: (lt) => Math.max(decay(lt, RT(D), 0.6, 4), decay(lt, RT(C), 0.25, 2), decay(lt, RT(C + 0.32), 0.35, 2.5), decay(lt, RT(DIE + 0.15), 0.4, 3)),
    flash: (lt) => (lt >= RT(D) + 0.05 && lt < RT(D) + 0.3 ? 0.8 * (1 - (lt - RT(D) - 0.05) / 0.25) : 0),
    dark: (lt) => window01(lt, 4.8, 12.6, 0.5) * 0.35,
    text(V, r, lt) {
      columns(V, r, lt, { t0: 5.0, t1: 8.85, cols: ['冤冤相報', '何時能了', '施主回頭是岸'], x: 0.40, who: '骨僧', pal: 'foe' });
      columns(V, r, lt, { t0: 9.05, t1: 12.5, cols: ['家師也說過', '你們沒讓他說完'], x: 0.80, who: '蕭寒' });
    },
    music: (lt) => keys([[0, 0.35], [2.8, 0.7], [5, 0.5], [12.6, 0.55], [14.8, 0.15], [RT(D), 0], [RT(DIE), 0], [RT(DIE) + 1.5, 0.65], [22.5, 0.6], [23.5, 0]], lt),
    events: [
      [5.0, () => AU.say('冤冤相報何時能了，施主回頭是岸。', 'foe')], [9.05, () => AU.say('家師也說過。你們沒讓他說完。')],
      [12.8, () => AU.whoosh(0.6, 200, 900, 0.3)], [L, () => AU.fireRoar(0.5)], [13.1, () => AU.shing()], [RT(TS + 0.15), () => AU.whoosh(0.2, 400, 3000, 0.5)],
      [RT(C), () => { AU.slash(); }], [RT(C + 0.32), () => AU.crackle()], [RT(C + 0.47), () => AU.boom(0.6)], [14.5, () => AU.drum(0.8)], [D - 0.05, () => AU.whoosh(0.18, 600, 5000, 0.7)], [RT(D), () => AU.slash()],
      [RT(DIE - 0.5), () => AU.ting()], [RT(DIE), () => AU.boom(0.8)], [RT(D + 1.5 + 0.15), () => AU.whoosh(0.25, 500, 2200, 0.25)], [RT(D + 1.5 + 0.43), () => AU.click()],
    ],
  };
}

// =====================================================================================================================
// 第五幕　月城 — 魔君 in the castle hall: the signature line, and the sword qi
// The swordsman's move is 劍氣 Sword Qi's (commit cfc1b16): back turned, sword planted in the earth, hand on the hilt; as he
// speaks he draws it out and swings it back onto his shoulder; just before the strike he spins round and the qi flies;
// after the kill he turns his back again. s = lt - O is Sword Qi's own clock for all of it.
function act5() {
  const O = 5.7, sq = (s) => s + O;
  const HIT = sq(9.34), QI0 = sq(9.14), SPLIT = HIT + 1.3;
  const { W, RT } = timing([[HIT, 0.42]]);
  const HX = 96, DX = 236;
  const demonY = (a) => GROUND - 8 + Math.round(Math.sin(a * 2) * 2);
  const T_PULL = sq(4.45), T_OUT = sq(4.95), T_ON = sq(5.8), T_TURN = sq(8.8), T_AWAY = sq(12.1);
  const BREATH = 14.0;
  function heroPose(w, a) {
    const f = frame6(a);
    if (w < T_PULL) return { kind: 'shoulder', frame: f, fist: PLANT, ang: UP, flip: true };
    if (w < T_OUT) { const k = ease((w - T_PULL) / (T_OUT - T_PULL)); return { kind: 'shoulder', frame: f, fist: [PLANT[0], lerp(PLANT[1], DRAWN[1], k)], ang: UP, flip: true }; }
    if (w < T_ON) { const k = ease((w - T_OUT) / (T_ON - T_OUT)); return { kind: 'shoulder', frame: f, fist: [lerp(DRAWN[0], REST[0], k), lerp(DRAWN[1], REST[1], k)], ang: lerp(UP, SH2, k), flip: true, swing: k }; }
    if (w < sq(8.95)) { const lift = w > sq(8.7) ? ease((w - sq(8.7)) / 0.25) * 0.35 : 0; return { kind: 'shoulder', frame: f, fist: REST, ang: SH + lift, flip: w < T_TURN, turn: w >= T_TURN }; }
    const p = swing(w, sq(8.95), 10.95 - 9.17, f);
    if (p.kind === 'shoulder' && p.settled) return { kind: 'shoulder', frame: f, fist: REST, ang: SH, flip: w >= T_AWAY, turn: w >= T_AWAY && w < T_AWAY + 0.12 };
    return p;
  }
  // the sword-qi: larger than Sword Qi's, across the hall into the demon's heart, through his fire
  const Q0 = [HX + 30, GROUND - 25], Q1 = [DX - 14, GROUND - 70];
  const QV = [(Q1[0] - Q0[0]) / (HIT - QI0), (Q1[1] - Q0[1]) / (HIT - QI0)], QANG = Math.atan2(QV[1], QV[0]);
  const qiPos = (w) => [Q0[0] + QV[0] * (w - QI0), Q0[1] + QV[1] * (w - QI0)], qiR = (w) => 10 + 16 * ease((w - QI0) / 0.1);
  function qi(g, w, sil) {
    if (w < QI0) return;
    const fade = w > HIT ? 1 - clamp((w - HIT - 0.1) / 0.3) : 1; if (fade <= 0) return;
    const [x, y] = qiPos(w), R = qiR(w);
    if (sil) { crescent(g, x, y, R, 9, QANG, '#000', 1); return; }
    g.globalCompositeOperation = 'lighter';
    for (let k = 12; k >= 1; k--) { const wk = w - k * 0.009; if (wk < QI0) continue; const [ax, ay] = qiPos(wk); crescent(g, ax, ay, qiR(wk) - k * 0.5, 6, QANG, k > 6 ? '#16348a' : '#2f6ee8', 0.42 * (1 - k / 13) * fade); }
    g.globalCompositeOperation = 'source-over';
    qiCrescent(g, x, y, R, QANG, fade);
    for (let i = 0; i < 80; i++) {
      const ts = QI0 + i * 0.0045, life = 0.25 + rnd(i) * 0.35, age = w - ts; if (age < 0 || age > life || ts > HIT + 0.12) continue;
      const [sx, sy] = qiPos(ts), off = (rnd(i + 1) - 0.5) * 2 * qiR(ts) * 0.9, x0 = sx + Math.cos(QANG + Math.PI / 2) * off, y0 = sy + Math.sin(QANG + Math.PI / 2) * off;
      g.globalAlpha = 1 - age / life; px(g, x0 + (-15 - rnd(i + 2) * 45) * age, y0 + ((rnd(i + 3) - 0.5) * 40 + 10) * age + 30 * age * age, i % 3 ? '#bfe4ff' : '#ffffff');
    }
    g.globalAlpha = 1;
  }
  // his fire: the demon's breath, blown toward the swordsman, torn in two where the qi passes
  function fire(g, w, a, sil) {
    if (w < BREATH || w > HIT + 0.6) return;
    const f = Math.min(3, Math.floor((w - BREATH) * 5)), mx = DX + 4, my = demonY(a) - 50;
    const split = w > QI0 + 0.06 ? ease((w - QI0 - 0.06) / 0.35) : 0, fade = 1 - clamp((w - HIT) / 0.5);
    for (const half of [0, 1]) {
      g.save(); g.globalAlpha = fade; g.beginPath(); g.rect(mx - 170, half ? my : my - 60, 175, 60); g.clip();
      g.translate(mx, my + (half ? 1 : -1) * split * 22); g.scale(-1, 1);
      g.drawImage(IMG.breath, f * 160, 0, 160, 96, -14, -58, 160, 96);
      g.restore();
    }
  }
  function demon(g, w, a, sil) {
    const y = demonY(w < HIT ? a : HIT + 30), f = w < HIT ? frameAt('demon', 'idle', a) : 2;
    if (w < SPLIT - 0.6 || sil) { drawSpr(g, 'demon', 'idle', f, DX, y, true); return; }
    const fc = frameCanvas('demon', 'idle', f, true, DX, y), n = [0.94, 0.34], c = n[0] * fc.w * 0.52 + n[1] * fc.h * 0.5;
    shatter(g, fc.cv, fc.ox, fc.oy, { n, c, k: ease((w - SPLIT) / 0.6), sep: [-10, 22], back: 0.6, d: w - SPLIT - 0.35, span: 1.5, drift: [6, -26], ash: [200, 40, 50], edge: clamp((w - (SPLIT - 0.6)) / 0.4) * (1 - clamp((w - SPLIT) / 0.6)), glow: [190, 230, 255], seed: 7 });
  }
  const back = (g, lt, w, a) => {
    g.fillStyle = '#0b1c22'; g.fillRect(-M, -M, VW + 2 * M, VH + 2 * M);
    const yo = Math.round(lerp(-14, -92, ease((lt - 2.6) / 2.8)));
    g.drawImage(IMG.castle, -98, yo);
    // the window's light: flaring white when he comes apart
    const flare = w > SPLIT ? Math.max(0, 1 - (w - SPLIT) / 1.6) : 0;
    g.globalCompositeOperation = 'lighter';
    const wx = -98 + 330, wy = yo + 140, sg = g.createLinearGradient(wx, wy, wx + 30, wy + 140);
    sg.addColorStop(0, `rgba(170,230,210,${0.16 + 0.4 * flare})`); sg.addColorStop(1, 'rgba(170,230,210,0)');
    g.fillStyle = sg; g.beginPath(); g.moveTo(wx - 28, wy - 60); g.lineTo(wx + 28, wy - 60); g.lineTo(wx + 70, GROUND + 10); g.lineTo(wx - 50, GROUND + 10); g.fill();
    if (flare > 0) { g.fillStyle = `rgba(200,240,255,${0.35 * flare})`; g.fillRect(-M, -M, VW + 2 * M, VH + 2 * M); }
    g.globalCompositeOperation = 'source-over';
    motes(g, a * 0.4, 26, ['#bff0e0', '#ffe0a0'], 10, 140);
  };
  const actors = (g, lt, w, a, sil) => {
    demon(g, w, a, sil);
    if (!sil) fire(g, w, a, sil);
    drawHero(g, HX, GROUND, heroPose(w, a), { sil, eye: eyeFlash(w, sq(8.48)), shine: shineAt(lt, [sq(6.1), sq(7.1), sq(8.48)]), star: lt >= sq(8.48) });
    qi(g, w, sil);
  };
  const front = (g, lt, w, a) => {
    for (let i = 0; i < 26; i++) { const t = w - HIT - i * 0.01; if (t < 0 || t > 1.0) continue; const an = rnd(i + 70) * Math.PI * 2, sp = 40 + rnd(i + 71) * 90; g.globalAlpha = 1 - t; px(g, Q1[0] + Math.cos(an) * sp * t, Q1[1] + Math.sin(an) * sp * t, i % 2 ? '#ff6050' : '#bfe4ff'); }
    g.globalAlpha = 1;
  };
  return {
    num: '第五幕', name: '月城', short: '五', dur: 25, track: 'glass', amb: 'still', W, RT, back, actors, front, paid: 5, ledgerT: 19.6,
    impacts: [{ w: HIT, cx: Q1[0], cy: Q1[1], d: 0.42 }],
    camera(lt) {
      if (lt >= 5.3 && lt < 9.35) return { z: 2, fx: 200, fy: 78 };
      if (lt >= sq(3.7) && lt < sq(8.35)) { const p = (lt - sq(3.7)) / 4.65; return { z: 2, fx: HX + 11 + 12 * p, fy: 117 }; }
      return WIDE;
    },
    shake: (lt) => Math.max(decay(lt, RT(HIT), 0.8, 5), decay(lt, BREATH, 1.0, 1.5), decay(lt, RT(SPLIT), 0.6, 3), lt >= sq(7.55) && lt < sq(7.55) + 0.15 ? 0.6 : 0),
    flash: (lt) => (lt >= RT(HIT) + 0.05 && lt < RT(HIT) + 0.32 ? 0.85 * (1 - (lt - RT(HIT) - 0.05) / 0.27) : 0),
    dark: (lt) => window01(lt, 5.2, sq(8.4), 0.5) * 0.4 + clamp((lt - sq(8.4)) / 0.4) * (1 - clamp((lt - sq(9.4)) / 0.6)) * 0.15,
    text(V, r, lt) {
      columns(V, r, lt, { t0: 5.4, t1: 9.3, cols: ['師姪', '玄霜劍譜', '本該是我的'], x: 0.36, who: '魔君', pal: 'foe' });
      columns(V, r, lt, { t0: sq(3.9) - 0.25, t1: sq(8.35), cols: ['恩怨難以改', '取命百步內'], x: 0.80, size: 0.092, rate: 0.32, seal: '蕭寒', sealT: sq(7.55) });
    },
    music: (lt) => keys([[0, 0.3], [2.8, 0.6], [5.3, 0.45], [sq(3.9), 0.4], [sq(8.3), 0.38], [HIT - 0.3, 0.12], [RT(HIT), 0], [RT(SPLIT) + 0.4, 0], [RT(SPLIT) + 1.5, 0.6], [24, 0.55], [25, 0]], lt),
    events: [
      [3.0, () => AU.drum(0.5)], [5.4, () => AU.say('師姪，玄霜劍譜，本該是我的。', 'demon')],
      [sq(3.9), () => AU.say('恩怨難以改')], [T_PULL, () => AU.whoosh(0.4, 200, 900, 0.25)], [T_OUT, () => { AU.shing(); AU.whoosh(0.3, 300, 2400, 0.35); }],
      [sq(5.85), () => AU.say('取命百步內')], [sq(7.55), () => { AU.drum(0.45); AU.click(); }],
      [BREATH, () => AU.fireRoar(1.4)], [sq(8.36), () => AU.drum(0.9)], [sq(8.48), () => AU.shing()], [T_TURN, () => AU.whoosh(0.15, 800, 3000, 0.3)],
      [sq(8.95), () => AU.whoosh(0.22, 400, 3200, 0.6)], [QI0 - 0.02, () => AU.qiFly()], [HIT, () => AU.slash()],
      [RT(SPLIT - 0.6), () => AU.ting()], [RT(SPLIT), () => { AU.boom(0.9); AU.thud(0.6); }],
      [RT(sq(11.1)), () => AU.whoosh(0.25, 500, 2200, 0.25)], [RT(sq(11.38)), () => AU.click()], [RT(T_AWAY), () => AU.whoosh(0.15, 700, 2000, 0.2)],
    ],
  };
}

// =====================================================================================================================
// 終幕　月下 — the moon over the lake; the master's grave; he walks on
function ending() {
  const { W, RT } = timing([]);
  const HX = 112, GRAVE = 74, WALK = 11.0;
  const heroX = (w) => (w < WALK ? HX : HX + 27 * (w - WALK));
  const back = (g, lt, w, a) => {
    g.drawImage(IMG.moon, -30, -6);
    glow(g, 256, 42, 46, 'rgba(150,180,240,A)', 0.22);
    motes(g, a * 0.5, 18, ['#cfe0ff', '#ffe6a0'], 40, 100);
    // the ledge in front: dark earth and grass
    g.fillStyle = '#04070c';
    g.beginPath(); g.moveTo(-M, GROUND - 3); for (let x = -M; x <= VW + M; x += 6) g.lineTo(x, GROUND - 2 + Math.sin(x * 0.04) * 1.5 + rnd(x) * 1.5); g.lineTo(VW + M, VH + M); g.lineTo(-M, VH + M); g.fill();
    for (let x = -M; x < VW + M; x += 2) { const h = 1 + Math.floor(rnd(x * 2.3) * 3), sw = Math.round(Math.sin(a * 1.2 + x * 0.1) * 0.6); g.fillStyle = rnd(x + 5) > 0.75 ? '#1c2a3e' : '#0c1420'; g.fillRect(x + sw, GROUND - 1 - h, 1, h); }
    // the grave: a small mound, a stone, three sticks of incense
    g.fillStyle = '#0a0f18'; g.fillRect(GRAVE - 12, GROUND - 3, 24, 3); g.fillRect(GRAVE - 9, GROUND - 5, 18, 2);
    g.fillStyle = '#2a3348'; g.fillRect(GRAVE - 5, GROUND - 20, 10, 16); g.fillRect(GRAVE - 4, GROUND - 21, 8, 1);
    g.fillStyle = '#3e4a64'; g.fillRect(GRAVE - 5, GROUND - 20, 1, 16); g.fillStyle = '#161c2a'; g.fillRect(GRAVE - 2, GROUND - 17, 4, 9);
    for (let i = 0; i < 3; i++) {
      const x = GRAVE + 9 + i * 2; g.fillStyle = '#5a3020'; g.fillRect(x, GROUND - 9 - (i % 2), 1, 6); px(g, x, GROUND - 10 - (i % 2), '#ff7030');
      for (let k = 0; k < 10; k++) { const y = GROUND - 12 - k * 3 - ((a * 6) % 3), sx = x + Math.round(Math.sin(a * 1.5 + k * 0.6 + i) * (k * 0.35)); g.globalAlpha = 0.28 * (1 - k / 10); px(g, sx, y, '#b8c4d8'); }
      g.globalAlpha = 1;
    }
  };
  const actors = (g, lt, w, a, sil) => {
    if (w < WALK) { drawHero(g, HX, GROUND, restPose(frame6(a)), { sil, shine: shineAt(lt, [4.2, 9.9]), star: true }); return; }
    drawHero(g, heroX(w), GROUND, { kind: 'anim', name: 'run', i: Math.floor((w - WALK) * 9) % 12 }, { sil });
  };
  return {
    num: '終幕', name: '月下', short: '終', dur: 24, track: 'bitter', amb: 'wind', W, RT, back, actors, end: true,
    camera: (lt) => shots([[5.4, 10.4, 2, 141, 117]], lt),
    dark: (lt) => window01(lt, 5.3, 10.4, 0.5) * 0.35,
    text(V, r, lt) {
      columns(V, r, lt, { t0: 5.6, t1: 10.3, cols: ['師父', '五筆血債', '今夜還清'], x: 0.80, who: '蕭寒', rate: 0.26 });
      banner(V, r, lt, 13.4, 99, '江湖路遠　恩怨兩清', 0.44, 0.07, 'hero', 0.12);
      if (lt > 15.6) { const k = clamp((lt - 15.6) / 0.8); V.save(); V.globalAlpha = k * 0.85; V.fillStyle = '#c9b8a6'; V.textAlign = 'center'; V.textBaseline = 'middle'; V.font = `700 ${Math.round(r.h * 0.04)}px ${KAI_}`; V.fillText('— 劇　終 —', r.x + r.w / 2, r.y + r.h * 0.555); V.restore(); }
    },
    music: (lt) => keys([[0, 0.4], [2.8, 0.8], [22, 0.75], [24, 0.0]], lt),
    events: [[5.6, () => AU.say('師父，五筆血債，今夜還清。')], [13.4, () => AU.drum(0.6)]],
  };
}
const KAI_ = '"DFKai-SB","BiauKai","Kaiti TC","STKaiti","KaiTi","TW-Kai","Noto Serif TC","Noto Serif CJK TC",serif';

export const SCENES = [prologue(), act1(), act2(), act3(), act4(), act5(), ending()];

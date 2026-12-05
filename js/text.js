// The words, drawn at screen resolution over the pixel scene, in the manner of 劍氣 Sword Qi: kaishu glyphs that land
// large and settle, a red after-glow, an ink wash behind each column, seals. Columns read top to bottom, right to left.
import { clamp, ease, lerp } from './fx.js';

export const KAI = '"DFKai-SB","BiauKai","Kaiti TC","STKaiti","KaiTi","TW-Kai","Noto Serif TC","Noto Serif CJK TC","Songti TC","PMingLiU","MingLiU",serif';
// palettes: the swordsman's words glow blood red; his enemies' a cold ghost light
const PAL = {
  hero: { fill: '#f6eedc', glow: 'rgba(190,20,30,0.9)', after: '#ff3a3a', tag: '#b0141f' },
  foe: { fill: '#dfe6ee', glow: 'rgba(70,120,230,0.85)', after: '#6aa0ff', tag: '#2a3a6a' },
  dim: { fill: '#e8dccb', glow: 'rgba(150,30,20,0.6)', after: '#ff7050', tag: '#7a1a12' },
};

export function glyph(V, ch, x, y, size, p, fade = 1, pal = PAL.hero, glow = 1) {
  if (p <= 0 || ch === '　' || ch === ' ') return;
  const e = ease(p), sc = 1 + 0.7 * (1 - e);
  V.save(); V.translate(x, y); V.scale(sc, sc);
  V.font = `700 ${size}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle';
  if (p < 1) { V.globalAlpha = (1 - p) * 0.6 * fade; V.fillStyle = pal.after; V.fillText(ch, 0, 0); }
  V.globalAlpha = clamp(p * 1.6) * fade;
  V.shadowColor = pal.glow; V.shadowBlur = size * 0.28 * glow;
  V.lineWidth = Math.max(1, size * 0.06); V.strokeStyle = 'rgba(10,0,0,0.85)'; V.strokeText(ch, 0, 0);
  V.fillStyle = pal.fill; V.fillText(ch, 0, 0);
  V.restore();
}
export function seal(V, x, y, sz, chars, p, fade = 1, color = '#b0141f') {
  if (p <= 0) return;
  const sc = 1 + 1.4 * (1 - clamp(p));
  V.save(); V.translate(x, y); V.scale(sc, sc); V.globalAlpha = fade * clamp(p) * 0.92; V.rotate(-0.05);
  V.fillStyle = color; V.fillRect(-sz / 2, -sz / 2, sz, sz);
  V.strokeStyle = '#f2d8c8'; V.lineWidth = Math.max(1, sz * 0.04); V.strokeRect(-sz / 2 + sz * 0.08, -sz / 2 + sz * 0.08, sz * 0.84, sz * 0.84);
  V.fillStyle = '#f6e6da'; V.textAlign = 'center'; V.textBaseline = 'middle';
  if (chars.length === 1) { V.font = `700 ${sz * 0.62}px ${KAI}`; V.fillText(chars, 0, sz * 0.02); }
  else { V.font = `700 ${sz * 0.36}px ${KAI}`; V.fillText(chars[0], 0, -sz * 0.19); V.fillText(chars[1], 0, sz * 0.2); }
  V.restore();
}

// a spoken line as vertical columns. s: { t0, t1, cols: [...], x (fraction of the width for the first, right-most
// column), who (speaker name), pal ('hero' | 'foe'), seal (two characters stamped after the last column), rate }
export function columns(V, r, lt, s) {
  if (lt < s.t0 - 0.05 || lt > s.t1) return;
  const pal = PAL[s.pal || 'hero'], cs = Math.round(r.h * (s.size || 0.078)), step = cs * 1.1, gap = cs * 1.35, y0 = r.y + r.h * (s.size ? 0.21 : 0.245);
  const fade = 1 - clamp((lt - (s.t1 - 0.32)) / 0.32), rate = s.rate || 0.2;
  V.save();
  let n = 0;
  const t0 = s.t0 + 0.25;
  s.cols.forEach((col, c) => {
    const x = r.x + r.w * s.x - c * gap;
    const shown = clamp((lt - t0 - n * rate) / (rate * col.length + 0.2));
    if (shown > 0) { // an ink wash behind the column, running down as it is written
      const h = (step * col.length + cs * 0.6) * ease(shown), g = V.createLinearGradient(x - cs, 0, x + cs, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(5,0,2,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      V.globalAlpha = fade; V.fillStyle = g; V.fillRect(x - cs, y0 - cs * 0.6, cs * 2, h); V.globalAlpha = 1;
    }
    for (let i = 0; i < col.length; i++) glyph(V, col[i], x, y0 + i * step, cs, clamp((lt - t0 - (n + i) * rate) / 0.3), fade, pal);
    n += col.length;
  });
  // the speaker: a small name tag above the first column
  if (s.who) {
    const k = clamp((lt - s.t0) / 0.25) * fade, tz = cs * 0.42, x = r.x + r.w * s.x, y = y0 - cs * 1.05;
    V.globalAlpha = k * 0.95; V.fillStyle = pal.tag; V.fillRect(x - tz * 0.75, y - tz * 1.2, tz * 1.5, tz * 2.4);
    V.fillStyle = '#f4e8dc'; V.font = `700 ${tz}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle';
    V.fillText(s.who[0], x, y - tz * 0.55); V.fillText(s.who[1], x, y + tz * 0.6);
    V.globalAlpha = 1;
  }
  if (s.seal && s.sealT && lt >= s.sealT) {
    const last = s.cols.length - 1, x = r.x + r.w * s.x - last * gap - gap * 0.85, y = y0 + (s.cols[last].length - 0.8) * step;
    seal(V, x, y, cs * 0.95, s.seal, (lt - s.sealT) / 0.14, fade);
  }
  V.restore();
}

// one horizontal line of calligraphy (the prologue's narration, the closing)
export function banner(V, r, lt, t0, t1, text, yf = 0.5, size = 0.062, pal = 'dim', rate = 0.09, band = true) {
  if (lt < t0 || lt > t1) return;
  const P = PAL[pal], cs = Math.round(r.h * size), step = cs * 1.08, x0 = r.x + r.w / 2 - (text.length - 1) * step / 2, y = r.y + r.h * yf;
  const fade = 1 - clamp((lt - (t1 - 0.5)) / 0.5), shown = clamp((lt - t0) / (rate * text.length + 0.3));
  if (band) {
    const g = V.createLinearGradient(r.x, 0, r.x + r.w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(4,0,2,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    V.save(); V.globalAlpha = ease(shown) * fade; V.fillStyle = g; V.fillRect(r.x, y - cs * 0.85, r.w, cs * 1.7); V.restore();
  }
  for (let i = 0; i < text.length; i++) glyph(V, text[i], x0 + i * step, y, cs, clamp((lt - t0 - i * rate) / 0.3), fade, P, 0.8);
}

// the act's title card: black, 第X幕 small, the name large, a red brush stroke, a seal
export function titleCard(V, r, lt, num, name, sealChars = '恩怨') {
  if (lt > 3.0) return;
  const bg = 1 - clamp((lt - 2.2) / 0.7);
  V.save();
  V.globalAlpha = bg; V.fillStyle = '#000'; V.fillRect(r.x, r.y, r.w, r.h); V.globalAlpha = 1;
  const fade = 1 - clamp((lt - 2.15) / 0.5), cx = r.x + r.w / 2, cy = r.y + r.h * 0.48;
  // 第X幕
  const sz = Math.round(r.h * 0.05);
  V.globalAlpha = clamp((lt - 0.15) / 0.4) * fade; V.font = `700 ${sz}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle';
  V.fillStyle = '#c8a890'; V.fillText(num.split('').join('　'), cx, cy - r.h * 0.16);
  V.globalAlpha = 1;
  // the brush stroke under the name
  const k = ease((lt - 0.9) / 0.5), w = r.w * 0.36 * k;
  if (k > 0) {
    V.save(); V.globalAlpha = fade * 0.9; V.fillStyle = '#8a0e18';
    V.beginPath(); V.moveTo(cx - r.w * 0.18, cy + r.h * 0.11); V.quadraticCurveTo(cx - r.w * 0.18 + w * 0.5, cy + r.h * 0.095, cx - r.w * 0.18 + w, cy + r.h * 0.112);
    V.lineTo(cx - r.w * 0.18 + w, cy + r.h * 0.118); V.quadraticCurveTo(cx - r.w * 0.18 + w * 0.5, cy + r.h * 0.128, cx - r.w * 0.18, cy + r.h * 0.12); V.fill();
    V.restore();
  }
  const cs = Math.round(r.h * 0.15), step = cs * 1.25, x0 = cx - (name.length - 1) * step / 2;
  for (let i = 0; i < name.length; i++) glyph(V, name[i], x0 + i * step, cy, cs, clamp((lt - 0.45 - i * 0.28) / 0.3), fade);
  seal(V, x0 + (name.length - 1) * step + cs * 0.95, cy + cs * 0.3, cs * 0.42, sealChars, (lt - 1.25) / 0.14, fade);
  V.restore();
}

// the ledger of blood debts: five names; those already paid struck through in red, the newest struck as we watch
export const NAMES = ['鬼刀', '山魈', '牛魔', '骨僧', '魔君'];
export function ledger(V, r, lt, t0, paid) {
  const t1 = t0 + 3.3; if (lt < t0 || lt > t1) return;
  const fade = clamp((lt - t0) / 0.35) * (1 - clamp((lt - (t1 - 0.4)) / 0.4)), cs = Math.round(r.h * 0.058), cy = r.y + r.h * 0.5;
  const g = V.createLinearGradient(r.x, 0, r.x + r.w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.2, 'rgba(6,0,2,0.78)'); g.addColorStop(0.8, 'rgba(6,0,2,0.78)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  V.save(); V.globalAlpha = fade; V.fillStyle = g; V.fillRect(r.x, cy - cs * 1.4, r.w, cs * 2.8);
  const span = r.w * 0.12, x0 = r.x + r.w / 2 - span * 1.7;
  seal(V, x0 - span * 0.95, cy, cs * 1.3, '血債', 1, fade, '#8a0e18');
  NAMES.forEach((nm, i) => {
    const x = x0 + i * span * 0.85 + span * 0.25, done = i < paid - 1, now = i === paid - 1;
    V.globalAlpha = fade * (i < paid ? 0.7 : 1);
    V.font = `700 ${cs}px ${KAI}`; V.textAlign = 'center'; V.textBaseline = 'middle';
    V.fillStyle = '#e8dccb'; V.fillText(nm, x, cy);
    const k = done ? 1 : now ? ease((lt - t0 - 0.9) / 0.35) : 0;
    if (k > 0) { // the red stroke
      V.globalAlpha = fade; V.fillStyle = '#c0141f';
      const w = cs * 2.5, x1 = x - w / 2;
      V.beginPath(); V.moveTo(x1, cy + cs * 0.28); V.lineTo(x1 + w * k, cy - cs * 0.3 * k + cs * 0.28 * (1 - k) - cs * 0.0);
      V.lineTo(x1 + w * k, cy - cs * 0.3 * k + cs * 0.28 * (1 - k) + cs * 0.16); V.lineTo(x1, cy + cs * 0.42); V.fill();
    }
  });
  V.restore();
}
export { lerp };

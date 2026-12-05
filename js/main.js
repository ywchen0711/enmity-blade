// 恩怨刃 Enmity Blade — a pixel-art wuxia revenge drama with Moonshadow Castle II's art, built on 劍氣 Sword Qi's engine.
// Everything is drawn into a small 320x180 buffer (plus a margin for screen shake) and scaled up by whole pixels; the words
// are drawn on top at screen resolution. The whole piece is a pure function of the timeline time t, so it can be scrubbed
// (window.__eb.seek(t)) for screenshots, and any act can be jumped to.
import { loadArt } from './art.js';
import * as AU from './audio.js';
import { VW, VH, M, clamp, ease, rnd, speedLines } from './fx.js';
import { SCENES } from './scenes.js';
import { titleCard, ledger } from './text.js';

let acc = 0;
for (const s of SCENES) { s.t0 = acc; acc += s.dur; }
const T_END = acc;
const sceneAt = (t) => { let i = 0; while (i < SCENES.length - 1 && t >= SCENES[i + 1].t0) i++; return i; };

// ---- canvases
const view = document.getElementById('view');
const V = view.getContext('2d');
const worldC = document.createElement('canvas'); worldC.width = VW + 2 * M; worldC.height = VH + 2 * M;
const G = worldC.getContext('2d');
const layerC = document.createElement('canvas'); layerC.width = worldC.width; layerC.height = worldC.height;
const L = layerC.getContext('2d');
let vignette = null;
function makeVignette() {
  const c = document.createElement('canvas'); c.width = worldC.width; c.height = worldC.height; const x = c.getContext('2d');
  const g = x.createRadialGradient(c.width / 2, c.height * 0.55, 40, c.width / 2, c.height * 0.55, c.width * 0.62);
  g.addColorStop(0, 'rgba(0,0,8,0)'); g.addColorStop(1, 'rgba(0,0,8,0.7)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return c;
}

// ---- one frame of the world
function renderWorld(s, lt, a) {
  const w = s.W(lt);
  G.setTransform(1, 0, 0, 1, M, M); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over';
  const imp = (s.impacts || []).find((i) => { const r = s.RT(i.w); return lt >= r && lt < r + 0.05; });
  if (imp) { // the impact frame: black silhouettes on white
    G.fillStyle = '#f4f6ff'; G.fillRect(-M, -M, worldC.width, worldC.height);
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, layerC.width, layerC.height);
    L.setTransform(1, 0, 0, 1, M, M); s.actors(L, lt, w, a, true);
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-in'; L.fillStyle = '#05050a'; L.fillRect(0, 0, layerC.width, layerC.height);
    L.globalCompositeOperation = 'source-over';
    G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(layerC, 0, 0); G.setTransform(1, 0, 0, 1, M, M);
    speedLines(G, 1, imp.cx, imp.cy, '#05050a');
    return;
  }
  s.back(G, lt, w, a);
  s.actors(G, lt, w, a, false);
  if (s.front) s.front(G, lt, w, a);
  for (const i of s.impacts || []) { const r = s.RT(i.w); if (lt >= r && lt < r + i.d + 0.12) speedLines(G, 1 - clamp((lt - r) / (i.d + 0.12)), i.cx, i.cy, '#ffffff'); }
  const dark = s.dark ? s.dark(lt) : 0;
  if (dark > 0) { G.fillStyle = `rgba(2,3,12,${dark})`; G.fillRect(-M, -M, worldC.width, worldC.height); }
  G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(vignette, 0, 0); G.setTransform(1, 0, 0, 1, M, M);
  // in from black after the title card, out to black at the scene's end
  const fade = Math.max(1 - clamp((lt - 2.4) / 0.9), s.end ? 0 : clamp((lt - (s.dur - 0.6)) / 0.6));
  if (fade > 0) { G.fillStyle = `rgba(0,0,0,${fade})`; G.fillRect(-M, -M, worldC.width, worldC.height); }
}

// ---- putting it on screen
let dpr = 1;
function resize() { dpr = Math.min(window.devicePixelRatio || 1, 3); view.width = Math.round(window.innerWidth * dpr); view.height = Math.round(window.innerHeight * dpr); }
function present(s, lt, quiet = false) {
  const cw = view.width, ch = view.height;
  V.setTransform(1, 0, 0, 1, 0, 0); V.globalAlpha = 1; V.imageSmoothingEnabled = false;
  V.fillStyle = '#000'; V.fillRect(0, 0, cw, ch);
  let sc = Math.min(cw / VW, ch / VH); if (sc >= 1) sc = Math.floor(sc);
  const r = { w: Math.round(VW * sc), h: Math.round(VH * sc) }; r.x = Math.round((cw - r.w) / 2); r.y = Math.round((ch - r.h) / 2);
  const cam = s.camera ? s.camera(lt) : { z: 1, fx: VW / 2, fy: VH / 2 }, k = sc * cam.z;
  const sx = clamp(cam.fx - VW / cam.z / 2, 0, VW - VW / cam.z), sy = clamp(cam.fy - VH / cam.z / 2, 0, VH - VH / cam.z);
  const amp = s.shake ? s.shake(lt) : 0;
  let shx = 0, shy = 0;
  if (amp) { const f = Math.floor(lt * 60); shx = Math.round((rnd(f) - 0.5) * 2 * amp) * sc; shy = Math.round((rnd(f + 999) - 0.5) * 2 * amp) * sc; }
  V.save(); V.beginPath(); V.rect(r.x, r.y, r.w, r.h); V.clip();
  V.drawImage(worldC, Math.round(r.x - (sx + M) * k + shx), Math.round(r.y - (sy + M) * k + shy), worldC.width * k, worldC.height * k);
  const fl = s.flash ? s.flash(lt) : 0;
  if (fl > 0) { V.globalAlpha = fl; V.fillStyle = '#f4f8ff'; V.fillRect(r.x, r.y, r.w, r.h); V.globalAlpha = 1; }
  const bar = quiet ? 0 : Math.round(r.h * 0.11 * ease((lt - 2.6) / 0.6));
  if (bar > 0) { V.fillStyle = '#000'; V.fillRect(r.x, r.y, r.w, bar); V.fillRect(r.x, r.y + r.h - bar, r.w, bar); }
  if (!quiet) s.text(V, r, lt);
  if (s.paid && !quiet) ledger(V, r, lt, s.ledgerT, s.paid);
  if (!quiet) titleCard(V, r, lt, s.num, s.name);
  V.restore();
}

// ---- the timeline: every scene's cues on one clock, plus the title-card drum and the ledger's brush stroke
const EVENTS = [];
SCENES.forEach((s, i) => {
  EVENTS.push([s.t0 + 0.45, () => AU.drum(0.55)]);
  for (const [lt, fn] of s.events || []) EVENTS.push([s.t0 + lt, fn]);
  if (s.paid) EVENTS.push([s.t0 + s.ledgerT + 0.9, () => AU.brush()]);
});
EVENTS.sort((a, b) => a[0] - b[0]);

let t = 0, playing = false, started = false, next = 0, frozen = false, curScene = -1;
const startEl = document.getElementById('start'), replayEl = document.getElementById('replay'), sndEl = document.getElementById('snd');
const navEl = document.getElementById('nav');
const T_REPLAY = SCENES[SCENES.length - 1].t0 + 17;

function enterScene(i) { // the act's music from where we are in it, and its ambience
  curScene = i; const s = SCENES[i];
  if (playing) { AU.playTrack(s.track, t - s.t0); AU.ambience(s.amb); }
  [...navEl.querySelectorAll('button[data-i]')].forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === i));
}
function jump(time) {
  t = clamp(time, 0, T_END); next = 0; while (next < EVENTS.length && EVENTS[next][0] < t) next++;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  replayEl.hidden = t < T_REPLAY;
  enterScene(sceneAt(t));
}
function begin(at = 0) {
  AU.unlock(); AU.stopAll();
  playing = true; started = true; frozen = false;
  startEl.hidden = true; navEl.hidden = false; document.body.classList.add('playing');
  jump(at);
}
startEl.addEventListener('click', () => begin(0));
replayEl.addEventListener('click', (e) => { e.stopPropagation(); begin(0); });
sndEl.addEventListener('click', (e) => { e.stopPropagation(); AU.unlock(); AU.setMuted(!AU.isMuted()); sndEl.textContent = AU.isMuted() ? '🔇' : '🔊'; });
// chapter navigation: one button per act, and "next"
SCENES.forEach((s, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.textContent = s.short; b.title = `${s.num}　${s.name}`;
  b.addEventListener('click', (e) => { e.stopPropagation(); begin(s.t0); });
  navEl.appendChild(b);
});
const skip = document.createElement('button'); skip.type = 'button'; skip.textContent = '跳過 ▸'; skip.className = 'skip'; skip.title = '下一幕';
skip.addEventListener('click', (e) => { e.stopPropagation(); const i = sceneAt(t); if (i < SCENES.length - 1) begin(SCENES[i + 1].t0); });
navEl.appendChild(skip);
window.addEventListener('keydown', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && (!started || !replayEl.hidden)) { e.preventDefault(); begin(0); return; }
  if (!started) return;
  const i = sceneAt(t);
  if (e.key === 'ArrowRight' && i < SCENES.length - 1) begin(SCENES[i + 1].t0);
  if (e.key === 'ArrowLeft') begin(SCENES[Math.max(0, t - SCENES[i].t0 < 2 ? i - 1 : i)].t0);
  if (e.key === 'm' || e.key === 'M') sndEl.click();
});
window.addEventListener('resize', resize);
if (window.matchMedia('(orientation: portrait)').matches && window.innerWidth < 700) document.body.classList.add('portrait');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playing) {
    const nt = Math.min(T_END, t + dt);
    while (next < EVENTS.length && EVENTS[next][0] <= nt) { if (EVENTS[next][0] >= t) EVENTS[next][1](); next++; }
    t = nt;
    const i = sceneAt(t); if (i !== curScene) enterScene(i);
    const s = SCENES[i]; AU.musicVolume(s.music ? s.music(t - s.t0) : 0.5);
    if (t >= T_REPLAY && replayEl.hidden) replayEl.hidden = false;
    if (t >= T_END) { playing = false; AU.ambience(null); }
  }
  const i = started ? sceneAt(t) : 0, s = SCENES[i], lt = started ? t - s.t0 : 0;
  // ambient time (idle breathing, drifting fog) stands still with the world during hit-stops
  const a = started ? s.t0 + s.W(lt) : now / 1000;
  if (started) { renderWorld(s, lt, a); present(s, lt); }
  else { renderWorld(s, 14.6, a); present(s, 14.6, true); }
  requestAnimationFrame(frame);
}

resize();
loadArt().then(() => {
  vignette = makeVignette();
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
}).catch((e) => { console.error(e); });

// for screenshots and tests: jump to any moment
window.__eb = {
  seek(time) { started = true; playing = false; frozen = true; startEl.hidden = true; navEl.hidden = false; jump(time); },
  play() { begin(0); },
  scenes: SCENES.map((s) => ({ num: s.num, name: s.name, t0: s.t0, dur: s.dur })),
  total: T_END,
  at(i, lt) { return SCENES[i].t0 + lt; },
  rt(i, w) { return SCENES[i].t0 + SCENES[i].RT(w); },
};

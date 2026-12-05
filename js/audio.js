// Sound, after 劍氣 Sword Qi's audio.js: one open-licence track per act (see CREDITS.md), decoded into WebAudio buffers so
// that any act can start at any point (chapter jumps) and phones play it after the first tap; wind / rain / fire
// ambiences, slashes, clangs and thunder synthesized in the browser; the lines spoken by the browser's own Chinese voice
// when it has one (Web Speech API). Nothing plays until the viewer taps.
let ac = null, master = null, noise = null, musicGain = null, amb = null;
let muted = false;
export const isMuted = () => muted;

const TRACKS = {
  prologue: 'assets/music/prologue.mp3', crypt: 'assets/music/crypt.mp3', clash: 'assets/music/clash.mp3', mirror: 'assets/music/mirror.mp3',
  rites: 'assets/music/rites.mp3', glass: 'assets/music/stainedglass.mp3', bitter: 'assets/music/bittersweet.mp3',
};
const BUF = {};
let cur = null; // { name, src, ctxStart, offset }

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 1;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // fetch and decode every act's music, the first acts first
    Object.entries(TRACKS).reduce((p, [k, url]) => p.then(() => fetch(url).then((r) => r.arrayBuffer()).then((b) => new Promise((res) => {
      const done = (buf) => { BUF[k] = buf; if (cur && cur.name === k && !cur.src) startSource(); res(); };
      const pr = ac.decodeAudioData(b, done, () => res()); if (pr && pr.catch) pr.catch(() => res());
    })).catch(() => {})), Promise.resolve());
  }
  if (ac.state === 'suspended') ac.resume();
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.03);
  if (m && 'speechSynthesis' in window) speechSynthesis.cancel();
}

// ---- music: play the act's track from `offset` seconds in
function startSource() {
  const b = BUF[cur.name]; if (!b) return;
  const off = Math.max(0, cur.offset + (ac.currentTime - cur.ctxStart));
  if (off >= b.duration) return;
  const s = ac.createBufferSource(); s.buffer = b; s.connect(musicGain); s.start(0, off); cur.src = s;
}
export function playTrack(name, offset = 0) {
  if (!ac) return;
  stopTrack();
  cur = { name, src: null, ctxStart: ac.currentTime, offset };
  startSource();
}
export function stopTrack() { if (cur && cur.src) { try { cur.src.stop(); } catch (e) { /* already stopped */ } } cur = null; }
export function musicVolume(v) { if (musicGain) musicGain.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ac.currentTime, 0.05); }
export function stopAll() { stopTrack(); ambience(null); if ('speechSynthesis' in window) speechSynthesis.cancel(); }

// ---- building blocks
const now = () => ac.currentTime;
function env(g, t0, peak, a, d) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
function noiseSrc(t0, dur) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.start(t0, Math.random()); s.stop(t0 + dur + 0.05); return s; }
function filt(type, f, q = 1) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
function tone(type, f0, f1, t0, dur, peak, a = 0.005) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  env(g, t0, peak, a, dur); chain(o, g, master); o.start(t0); o.stop(t0 + a + dur + 0.05);
}

// ---- ambiences: wind (graveyard, forest, castle, moon), rain, fire
export function ambience(kind) {
  if (!ac) return;
  if (amb && amb.kind === kind) return;
  if (amb) { const a = amb; a.g.gain.setTargetAtTime(0, now(), 0.3); setTimeout(() => { a.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* */ } }); }, 1500); amb = null; }
  if (!kind) return;
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const g = ac.createGain(); g.gain.value = 0; const nodes = [s];
  if (kind === 'rain') {
    const hp = filt('highpass', 900), lp = filt('lowpass', 7000); chain(s, hp, lp, g, master); g.gain.setTargetAtTime(0.16, now(), 0.8);
  } else if (kind === 'fire') {
    const f = filt('lowpass', 900), lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 3.3; lg.gain.value = 0.05; chain(lfo, lg, g.gain); lfo.start(); nodes.push(lfo);
    chain(s, f, g, master); g.gain.setTargetAtTime(0.12, now(), 0.8);
  } else {
    const f = filt('bandpass', 420, 0.6), lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 160; chain(lfo, lg, f.frequency); lfo.start(); nodes.push(lfo);
    chain(s, f, g, master); g.gain.setTargetAtTime(kind === 'still' ? 0.035 : 0.07, now(), 1.2);
  }
  s.start(); amb = { kind, g, nodes };
}
export function crackle() { // a spit of the fire
  if (!ac) return; const t = now(); for (let i = 0; i < 5; i++) { const s = noiseSrc(t + i * 0.05, 0.03), f = filt('bandpass', 2000 + Math.random() * 2000, 2), g = ac.createGain(); env(g, t + i * 0.05, 0.12, 0.002, 0.03); chain(s, f, g, master); }
}

// ---- the sounds
export function whoosh(dur = 0.28, f0 = 300, f1 = 2600, peak = 0.5) {
  if (!ac) return; const t = now(), s = noiseSrc(t, dur), f = filt('bandpass', f0, 1.4), g = ac.createGain();
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
  env(g, t, peak, dur * 0.45, dur * 0.55); chain(s, f, g, master);
}
export function shing() {
  if (!ac) return; const t = now();
  [[2637, 0.12], [3951, 0.07], [5274, 0.05], [7040, 0.03]].forEach(([f, p], i) => tone('sine', f, f * 0.995, t + i * 0.004, 1.3 - i * 0.2, p, 0.004));
  const s = noiseSrc(t, 0.15), hp = filt('highpass', 6000), g = ac.createGain(); env(g, t, 0.08, 0.003, 0.12); chain(s, hp, g, master);
}
export function qiFly() {
  if (!ac) return; const t = now(), s = noiseSrc(t, 0.5), f = filt('bandpass', 900, 3), g = ac.createGain();
  f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.25);
  env(g, t, 0.55, 0.12, 0.3); chain(s, f, g, master); tone('sawtooth', 220, 880, t, 0.25, 0.05, 0.02);
}
export function slash() {
  if (!ac) return; const t = now();
  const s = noiseSrc(t, 0.25), hp = filt('highpass', 1800), g = ac.createGain(); env(g, t, 0.9, 0.002, 0.2); chain(s, hp, g, master);
  tone('square', 1800, 300, t, 0.09, 0.08, 0.002); tone('sine', 120, 32, t, 0.9, 0.9, 0.003);
  const s2 = noiseSrc(t, 0.9), lp = filt('lowpass', 500), g2 = ac.createGain(); env(g2, t, 0.5, 0.004, 0.8); chain(s2, lp, g2, master);
  [1760, 2350].forEach((f) => tone('sine', f, f * 0.98, t + 0.01, 1.6, 0.05, 0.003));
}
export function clang() { // steel on steel: the parry
  if (!ac) return; const t = now();
  [[1250, 0.16], [1873, 0.1], [2710, 0.08], [3990, 0.05], [5200, 0.03]].forEach(([f, p]) => tone('triangle', f, f * 0.985, t, 0.9, p, 0.001));
  const s = noiseSrc(t, 0.12), bp = filt('bandpass', 3500, 1.2), g = ac.createGain(); env(g, t, 0.5, 0.001, 0.1); chain(s, bp, g, master);
  tone('sine', 200, 80, t, 0.2, 0.3, 0.002);
}
export function ting() { if (!ac) return; const t = now(); tone('sine', 4186, 4100, t, 0.9, 0.06, 0.003); tone('sine', 6272, 6200, t, 0.5, 0.025, 0.003); }
export function pop() {
  if (!ac) return; const t = now(); tone('sine', 220, 70, t, 0.18, 0.4, 0.003);
  const s = noiseSrc(t, 0.2), f = filt('bandpass', 900, 0.8), g = ac.createGain(); env(g, t, 0.25, 0.004, 0.15); chain(s, f, g, master);
}
export function knock(p = 0.35) { if (!ac) return; const t = now(); tone('sine', 160, 60, t, 0.14, p, 0.002); tone('triangle', 520, 300, t, 0.05, p * 0.25, 0.002); }
export function thud(p = 0.9) {
  if (!ac) return; const t = now(); tone('sine', 90, 30, t, 0.5, p, 0.004);
  const s = noiseSrc(t, 0.5), lp = filt('lowpass', 380), g = ac.createGain(); env(g, t, 0.6 * p, 0.005, 0.45); chain(s, lp, g, master);
  const s2 = noiseSrc(t + 0.02, 0.3), bp = filt('bandpass', 2400, 1.5), g2 = ac.createGain(); env(g2, t + 0.02, 0.08, 0.01, 0.25); chain(s2, bp, g2, master);
}
export function drum(p = 0.8) {
  if (!ac) return; const t = now(); tone('sine', 110, 46, t, 0.9, p, 0.004); tone('triangle', 180, 60, t, 0.25, p * 0.3, 0.002);
  const s = noiseSrc(t, 0.12), lp = filt('lowpass', 1200), g = ac.createGain(); env(g, t, p * 0.3, 0.002, 0.1); chain(s, lp, g, master);
}
export function click() { if (!ac) return; const t = now(); tone('square', 2400, 1200, t, 0.03, 0.08, 0.001); tone('sine', 1320, 1300, t + 0.03, 0.3, 0.05, 0.002); }
export function thunder(p = 0.8) {
  if (!ac) return; const t = now();
  const s = noiseSrc(t, 2.6), lp = filt('lowpass', 300), g = ac.createGain(); env(g, t, p, 0.02, 2.4); chain(s, lp, g, master);
  const s2 = noiseSrc(t, 0.4), bp = filt('bandpass', 1500, 0.7), g2 = ac.createGain(); env(g2, t, p * 0.5, 0.003, 0.35); chain(s2, bp, g2, master);
  tone('sine', 60, 28, t + 0.05, 1.6, p * 0.7, 0.05);
}
export function fireRoar(dur = 1.2) { // the demon's breath
  if (!ac) return; const t = now(), s = noiseSrc(t, dur), f = filt('lowpass', 400, 0.7), g = ac.createGain();
  f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1800, t + dur * 0.3); f.frequency.linearRampToValueAtTime(500, t + dur);
  env(g, t, 0.7, dur * 0.25, dur * 0.75); chain(s, f, g, master); tone('sawtooth', 70, 45, t, dur, 0.12, 0.1);
}
export function boom(p = 0.7) { // a burst of fire or light
  if (!ac) return; const t = now(); tone('sine', 140, 40, t, 0.7, p, 0.004);
  const s = noiseSrc(t, 0.7), lp = filt('lowpass', 1400), g = ac.createGain(); env(g, t, p * 0.7, 0.004, 0.6); chain(s, lp, g, master);
}
export function brush() { // the ledger's red stroke
  if (!ac) return; const t = now(), s = noiseSrc(t, 0.35), f = filt('bandpass', 1400, 0.8), g = ac.createGain();
  f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.3); env(g, t, 0.18, 0.05, 0.28); chain(s, f, g, master);
}

// ---- spoken lines (zh-TW / zh-HK voice when the browser has one); foes lower
let voice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices();
  return vs.find((v) => /zh[-_]TW/i.test(v.lang)) || vs.find((v) => /zh[-_]HK|yue/i.test(v.lang)) || vs.find((v) => /^zh|cmn/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { voice = pickVoice(); speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); }; }
export function say(text, who = 'hero') {
  if (muted || !('speechSynthesis' in window)) return;
  voice = voice || pickVoice();
  if (!voice) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang; u.rate = who === 'hero' ? 0.72 : 0.68; u.pitch = who === 'hero' ? 0.55 : who === 'demon' ? 0.1 : 0.3; u.volume = 1;
  speechSynthesis.speak(u);
}

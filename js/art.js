// The art: Moonshadow Castle II's sheets and backdrops (open packs, see CREDITS.md), loaded and, for the outdoor scenes,
// recoloured onto each scene's palette the way Moonshadow's env.js does it: each pixel's brightness mapped onto three
// colours (dark -> mid -> light), keeping transparency. Sprites keep their own colours.
import { SPRITES } from './spritedata.js';
import { GROUND, clamp } from './fx.js';

const FILES = {
  hero: 'assets/sprites/hero.png', shoulder: 'assets/sprites/hero_shoulder.png',
  skelL: 'assets/sprites/skelL.png', skelDeath: 'assets/sprites/skel_death.png',
  goblin: 'assets/sprites/goblin.png', gnu: 'assets/sprites/gnu.png', skelwiz: 'assets/sprites/skelwiz.png',
  demon: 'assets/sprites/demon.png', breath: 'assets/sprites/breath.png', fireball: 'assets/sprites/fireball.png',
  sky: 'assets/env/sky.png', mountains: 'assets/env/mountains.png', silhouette: 'assets/env/silhouette.png',
  graves: 'assets/env/graves.png', clouds: 'assets/env/clouds.png', tiles: 'assets/env/cemetery-tiles.png',
  fBack: 'assets/env/forest-back.png', fMid: 'assets/env/forest-mid.png', fFront: 'assets/env/forest-front.png', fLights: 'assets/env/forest-lights.png',
  ntSky: 'assets/env/nt-sky.png', ntMount: 'assets/env/nt-mountains.png', ntFar: 'assets/env/nt-far.png', ntTown: 'assets/env/nt-town.png', ntClouds: 'assets/env/nt-clouds.png',
  townBg: 'assets/env/town-bg.png', townMid: 'assets/env/town-mid.png', props: 'assets/env/town-props.png',
  church: 'assets/env/church.png', castle: 'assets/env/castle-hall.png', moon: 'assets/env/fullmoon.png',
};
export const IMG = {};
export const ART = {};

function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// warm: keep lit windows and lamps (strongly warm pixels) as a warm glow instead of mapping them onto the cold palette
function recolour(im, cols, sub, gain = 1.25, warm = null) {
  const [sx, sy, w, h] = sub || [0, 0, im.width, im.height];
  const c = canvas(w, h), x = c.getContext('2d');
  x.drawImage(im, sx, sy, w, h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data, [a, b, e] = cols.map(hex);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    if (warm && p[i] > 150 && p[i] - p[i + 2] > 70 && p[i + 1] > 90) { const k = p[i] / 255; p[i] = warm[0] * k; p[i + 1] = warm[1] * k; p[i + 2] = warm[2] * k; continue; }
    const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255, t = Math.min(1, l * gain);
    const [u, v, k] = t < 0.5 ? [a, b, t * 2] : [b, e, (t - 0.5) * 2];
    p[i] = u[0] + (v[0] - u[0]) * k; p[i + 1] = u[1] + (v[1] - u[1]) * k; p[i + 2] = u[2] + (v[2] - u[2]) * k;
  }
  x.putImageData(d, 0, 0);
  return c;
}
function crop(im, x, y, w, h) { const c = canvas(w, h); c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); return c; }

// ---- sprites
// the skeleton soldier of Sword Qi (its own sheet: idle and walk rows of 45x51 cells)
export const SKEL = { w: 45, h: 51, ax: 18, idleY: 0, walkY: 51 };
export const SKHEAD = { x: 19, y: 0, w: 11, h: 10 };
export const SOLDIER_FRAME = 2; // the idle frame he is in when struck (his head is cut from it; tools/build_death.py)
function cutSoldier(frame) {
  const body = canvas(SKEL.w, SKEL.h), bx = body.getContext('2d');
  bx.drawImage(IMG.skelL, frame * SKEL.w, SKEL.idleY, SKEL.w, SKEL.h, 0, 0, SKEL.w, SKEL.h);
  bx.clearRect(SKHEAD.x, SKHEAD.y, SKHEAD.w, SKHEAD.h);
  const head = canvas(SKHEAD.w, SKHEAD.h), hx = head.getContext('2d');
  hx.drawImage(IMG.skelL, frame * SKEL.w + SKHEAD.x, SKEL.idleY + SKHEAD.y, SKHEAD.w, SKHEAD.h, 0, 0, SKHEAD.w, SKHEAD.h);
  return { body, head };
}
function cell(key, anim, i) {
  const S = SPRITES[key], a = S.anims[anim], n = a.n; i = Math.max(0, Math.min(n - 1, i | 0));
  if (a.w) return { sx: i * a.w, sy: a.y, w: a.w, h: a.h, ax: a.ax, ay: Array.isArray(a.ay) ? a.ay[i] : a.ay };
  return { sx: i * S.w, sy: a.y, w: S.w, h: S.h, ax: S.ax, ay: S.ay };
}
export const nFrames = (key, anim) => SPRITES[key].anims[anim].n;
export const fps = (key, anim) => SPRITES[key].anims[anim].fps;
// the frame of an animation `time` seconds in (looping, or held on the last frame)
export function frameAt(key, anim, time, loop = true) {
  const n = nFrames(key, anim), f = Math.floor(Math.max(0, time) * fps(key, anim));
  return loop ? f % n : Math.min(n - 1, f);
}
// draw a sprite with its feet at (x, y); flip mirrors it (the packs' monsters face one way or the other)
export function drawSpr(g, key, anim, i, x, y = GROUND, flip = false, alpha = 1) {
  const c = cell(key, anim, i);
  g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); g.globalAlpha *= alpha;
  g.drawImage(IMG[key], c.sx, c.sy, c.w, c.h, -Math.round(c.ax), -c.ay, c.w, c.h);
  g.restore();
}
// one frame on its own canvas, already mirrored if asked, and where its top-left lands for feet at (x, y): for the shatter
const frames = new Map();
export function frameCanvas(key, anim, i, flip, x, y = GROUND) {
  const c = cell(key, anim, i), id = `${key}.${anim}.${i}.${flip}`;
  let cv = frames.get(id);
  if (!cv) { cv = canvas(c.w, c.h); const g = cv.getContext('2d'); if (flip) { g.translate(c.w, 0); g.scale(-1, 1); } g.drawImage(IMG[key], c.sx, c.sy, c.w, c.h, 0, 0, c.w, c.h); frames.set(id, cv); }
  const ax = flip ? c.w - Math.round(c.ax) : Math.round(c.ax);
  return { cv, ox: Math.round(x) - ax, oy: Math.round(y) - c.ay, w: c.w, h: c.h };
}

export function loadArt() {
  return Promise.all(Object.entries(FILES).map(([k, src]) => new Promise((res, rej) => {
    const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = () => rej(new Error('missing ' + src)); im.src = src;
  }))).then(() => {
    // the graveyard under the moon (Sword Qi's palette)
    ART.sky = recolour(IMG.sky, ['#04060f', '#22345f', '#eef4ff'], null, 1.7);
    ART.mountains = recolour(IMG.mountains, ['#0a1122', '#1a274a', '#5a70a6'], null, 1.6);
    ART.silhouette = recolour(IMG.silhouette, ['#03050f', '#0a1024', '#2b3b66'], null, 1.4);
    ART.graves = recolour(IMG.graves, ['#010205', '#04060f', '#141c34']);
    ART.fog = recolour(IMG.clouds, ['#000000', '#05080e', '#44587a']);
    ART.ground = recolour(IMG.tiles, ['#020304', '#0c1820', '#3c6670'], [64, 55, 64, 41]);
    Object.assign(ART, cutSoldier(SOLDIER_FRAME));
    // the burning town of the prologue
    ART.fireSky = recolour(IMG.townBg, ['#140304', '#7a1a08', '#ffb050'], null, 1.25);
    ART.fireTown = recolour(IMG.townMid, ['#040102', '#2e0806', '#c8501a'], null, 1.15);
    ART.smoke = recolour(IMG.clouds, ['#000000', '#120404', '#4a1a10']);
    // the black forest at night: the dusk forest turned to moonlit greens and blues
    ART.fBack = recolour(IMG.fBack, ['#03080c', '#0b1c24', '#26464e'], null, 1.3);
    ART.fMid = recolour(IMG.fMid, ['#020509', '#071219', '#173038'], null, 1.3);
    ART.fFront = recolour(IMG.fFront, ['#000102', '#02060a', '#0c1a20'], null, 1.3);
    ART.fLights = recolour(IMG.fLights, ['#000000', '#0c1c2c', '#7a9cc0'], null, 1.1);
    ART.fFog = recolour(IMG.clouds, ['#000000', '#040a0c', '#30484e']);
    // the town in the rain
    ART.ntSky = recolour(IMG.ntSky, ['#04070e', '#101a30', '#3a4c70'], null, 1.4);
    ART.ntMount = recolour(IMG.ntMount, ['#060a14', '#121c30', '#2c3c5a'], null, 1.4);
    ART.ntFar = recolour(IMG.ntFar, ['#070b16', '#141e34', '#3a4a6c'], null, 1.4, [200, 150, 80]);
    ART.ntTown = recolour(IMG.ntTown, ['#05080f', '#162034', '#5a6c94'], null, 1.5, [255, 190, 100]);
    ART.ntClouds = recolour(IMG.ntClouds, ['#000000', '#080c16', '#36445e']);
    ART.lamp = recolour(IMG.props, ['#0a0e18', '#28344e', '#8090b0'], [223, 49, 35, 108], 1.5, [255, 200, 110]);
    ART.cart = recolour(IMG.props, ['#05080f', '#141c2e', '#4a5a7c'], [109, 82, 93, 75], 1.4);
    // the chapel: the church pack's panels as they are; the castle hall and the moon as they are
    ART.chWindow = crop(IMG.church, 0, 0, 160, 192); ART.chColumn = crop(IMG.church, 176, 0, 128, 192);
    ART.chAltar = crop(IMG.church, 320, 0, 128, 192); ART.chGargoyle = crop(IMG.church, 464, 0, 80, 192);
  });
}
export { clamp };

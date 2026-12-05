"""Build the art of 恩怨刃 Enmity Blade from Moonshadow Castle II's open art packs (and two sheets made for 劍氣 Sword Qi).

Every sprite here is cut from the packs' own sheets: for one sprite, every frame of every animation used comes from sheets
that share one registration (the figure stands on the same spot in each cell), so all its frames are trimmed to one common
box and share one anchor (the point between the feet, measured on the idle frames). Backdrops are copied as they are, or
cropped / scaled where noted. Writes assets/sprites/*.png, assets/env/*.png and js/spritedata.js.
    python tools/build_assets.py
"""
import json, os, shutil, statistics
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MC = 'C:/MoonshadowCastle2'
ART = MC + '/assets/art'
SQ = 'C:/SwordQi'
SPR, ENV = os.path.join(ROOT, 'assets/sprites'), os.path.join(ROOT, 'assets/env')
LM = ART + '/luizmelo-monsters-creatures-fantasy'

def strip(file, fw, fh, n, row=0, first=0, cols=None):
    im = Image.open(file).convert('RGBA'); cols = cols or im.width // fw
    out = []
    for k in range(first, first + n):
        idx = row * cols + k
        out.append(im.crop(((idx % cols) * fw, (idx // cols) * fh, (idx % cols) * fw + fw, (idx // cols) * fh + fh)))
    return out

def leg_center(f):
    a = f.split()[3]; bb = a.getbbox()
    top = max(bb[1], bb[3] - 12)
    xs = [x for y in range(top, bb[3]) for x in range(bb[0], bb[2]) if a.getpixel((x, y)) > 40]
    return (min(xs) + max(xs)) / 2

def build(key, anims, anchor='idle'):
    """anims: {name: (frames, fps)} — all frames the same cell size and registration"""
    boxes = [f.getbbox() for fr, _ in anims.values() for f in fr if f.getbbox()]
    x0, y0 = min(b[0] for b in boxes), min(b[1] for b in boxes)
    x1, y1 = max(b[2] for b in boxes), max(b[3] for b in boxes)
    w, h = x1 - x0, y1 - y0
    idle = anims[anchor][0]
    ax = statistics.median(leg_center(f) for f in idle) - x0
    ay = max(f.getbbox()[3] for f in idle) - y0
    n = max(len(fr) for fr, _ in anims.values())
    sheet = Image.new('RGBA', (w * n, h * len(anims)))
    meta = {}
    for r, (name, (fr, fps)) in enumerate(anims.items()):
        for i, f in enumerate(fr): sheet.paste(f.crop((x0, y0, x1, y1)), (i * w, r * h))
        meta[name] = dict(y=r * h, n=len(fr), fps=fps)
    sheet.save(os.path.join(SPR, key + '.png'), optimize=True)
    print(f'{key}: cell {w}x{h}, anchor ({ax:.1f}, {ay}), ' + ', '.join(f'{k}:{v["n"]}' for k, v in meta.items()))
    return dict(src=f'assets/sprites/{key}.png', w=w, h=h, ax=round(ax, 1), ay=ay, anims=meta)

def main():
    os.makedirs(SPR, exist_ok=True); os.makedirs(ENV, exist_ok=True)
    data = {}
    # ---- from Sword Qi: the hero sheet (Moonshadow's), his blade-on-shoulder body, the skeleton soldier and its headless fall
    for f in ['hero.png', 'hero_shoulder.png', 'skelL.png', 'skel_death.png']:
        shutil.copy(f'{SQ}/assets/sprites/{f}', os.path.join(SPR, f))
    for f in ['sky.png', 'mountains.png', 'silhouette.png', 'graves.png', 'clouds.png', 'cemetery-tiles.png']:
        shutil.copy(f'{SQ}/assets/env/{f}', os.path.join(ENV, f))
    # ---- monsters
    G = LM + '/goblin'
    data['goblin'] = build('goblin', {'idle': (strip(G + '/idle.png', 150, 150, 4), 8), 'run': (strip(G + '/run.png', 150, 150, 8), 12),
                                      'death': (strip(G + '/death.png', 150, 150, 4), 10)})
    GN = ART + '/ars-notoria-bosses/gnu-120x100.png'
    data['gnu'] = build('gnu', {'idle': (strip(GN, 120, 100, 5, 0), 8), 'walk': (strip(GN, 120, 100, 5, 1), 10),
                                'attack': (strip(GN, 120, 100, 5, 2), 12), 'death': (strip(GN, 120, 100, 2, 3), 6)})
    SW = ART + '/gothicvania-church/skeleton-wizard-sheet.png'
    data['skelwiz'] = build('skelwiz', {'idle': (strip(SW, 81, 66, 5, 0), 8), 'attack': (strip(SW, 81, 66, 10, 1), 14),
                                        'death': (strip(ART + '/gothicvania-church/enemy-death-strip.png', 81, 66, 9), 14)})
    D = ART + '/gothicvania-patreon/demon'
    data['demon'] = build('demon', {'idle': (strip(D + '/idle.png', 160, 144, 6), 10)})
    fire = strip(D + '/breath-fire.png', 160, 96, 5)
    sheet = Image.new('RGBA', (160 * 5, 96))
    for i, f in enumerate(fire): sheet.paste(f, (i * 160, 0))
    sheet.save(os.path.join(SPR, 'breath.png'), optimize=True)
    shutil.copy(ART + '/gothicvania-church/fireball-strip.png', os.path.join(SPR, 'fireball.png'))
    # the hero: Moonshadow's own animation table for his sheet
    txt = open(MC + '/js/spritedata.js', encoding='utf8').read()
    allsp = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
    data['hero'] = allsp['hero']
    data['skelL'] = allsp['skelL']      # Sword Qi's copy of Moonshadow's skeleton soldier sheet: same table
    # ---- backdrops
    cp = {
        'forest-back.png': 'ansimuz-forest-bg/layers/parallax-forest-back-trees.png',
        'forest-mid.png': 'ansimuz-forest-bg/layers/parallax-forest-middle-trees.png',
        'forest-front.png': 'ansimuz-forest-bg/layers/parallax-forest-front-trees.png',
        'forest-lights.png': 'ansimuz-forest-bg/layers/parallax-forest-lights.png',
        'nt-sky.png': 'gothicvania-patreon/night-town/sky.png',
        'nt-mountains.png': 'gothicvania-patreon/night-town/mountains.png',
        'nt-far.png': 'gothicvania-patreon/night-town/far-buildings.png',
        'nt-town.png': 'gothicvania-patreon/night-town/town.png',
        'nt-clouds.png': 'gothicvania-patreon/night-town/clouds.png',
        'town-bg.png': 'gothicvania-town/background.png',
        'town-mid.png': 'gothicvania-town/middleground.png',
        'town-props.png': 'gothicvania-town/props.png',
        'church.png': 'gothicvania-church/backgrounds.png',
    }
    for dst, src in cp.items(): shutil.copy(f'{ART}/{src}', os.path.join(ENV, dst))
    # the castle hall: the right half of the old dark castle (one window, the clean one)
    Image.open(ART + '/gothicvania-patreon/old-dark-castle/background.png').crop((480, 0, 960, 304)).save(os.path.join(ENV, 'castle-hall.png'), optimize=True)
    # the full moon over the lake: a painting, brought down to the scene's pixel size
    moon = Image.open(ART + '/indiesquid-full-moon/dark-full-moon.png').convert('RGB')
    moon.resize((360, 238), Image.LANCZOS).quantize(48, dither=Image.Dither.NONE).convert('RGB').save(os.path.join(ENV, 'fullmoon.png'), optimize=True)
    js = ('// Built by tools/build_assets.py from Moonshadow Castle II\'s open art packs (see CREDITS.md). Do not edit.\n'
          '// Per sprite: its sheet, the cell size (w, h), the anchor between the feet (ax, ay) and per animation its row (y), frames, speed.\n'
          '// The hero keeps Moonshadow\'s own table (per-animation cells and anchors).\n'
          'export const SPRITES = ' + json.dumps(data, separators=(',', ':')) + ';\n')
    open(os.path.join(ROOT, 'js/spritedata.js'), 'w', encoding='utf8').write(js)

main()

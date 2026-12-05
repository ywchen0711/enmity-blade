"""The skeleton soldier's collapse without his head: LuizMelo's skeleton death animation (Monsters Creatures Fantasy, CC0) — the
pack Moonshadow Castle II's skeleton soldier comes from — with the skull found in every frame (matched against the head cut
from the idle frame the page uses) and taken out, since by then it has already rolled away.
    python tools/build_death.py <path to luizmelo-monsters-creatures-fantasy/skeleton>
      -> assets/sprites/skel_death.png and prints the anchor (feet) inside each frame
"""
import sys
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else 'C:/MoonshadowCastle2/assets/art/luizmelo-monsters-creatures-fantasy/skeleton'
FRAME = int(sys.argv[2]) if len(sys.argv) > 2 else 2      # the idle frame whose head the page cuts off
idle = Image.open(f'{SRC}/idle.png').convert('RGBA')
death = Image.open(f'{SRC}/death.png').convert('RGBA')
C = 150

# where Moonshadow's trimmed idle cell sits inside the 150x150 frames (union of the idle frames' boxes)
boxes = [idle.crop((i * C, 0, i * C + C, C)).getbbox() for i in range(4)]
x0, y0 = min(b[0] for b in boxes), min(b[1] for b in boxes)
AX, AY = x0 + 18, y0 + 51                       # the feet anchor (skelL idle: ax 18, h 51)
fr = idle.crop((FRAME * C, 0, FRAME * C + C, C))
head = fr.crop((x0 + 19, y0, x0 + 30, y0 + 10))  # the page's head rect (19, 0, 11, 10) in the trimmed cell
hp = head.load()
mask = [(x, y, hp[x, y][:3]) for y in range(head.height) for x in range(head.width) if hp[x, y][3]]

out_frames = []
for i in range(4):
    f = death.crop((i * C, 0, i * C + C, C))
    p = f.load()
    best, bxy = -1, None
    for oy in range(0, C - head.height):
        for ox in range(0, C - head.width):
            s = 0
            for x, y, c in mask:
                q = p[ox + x, oy + y]
                if q[3] and abs(q[0] - c[0]) + abs(q[1] - c[1]) + abs(q[2] - c[2]) < 40:
                    s += 1
            if s > best:
                best, bxy = s, (ox, oy)
    ox, oy = bxy
    print(f'frame {i}: head at {bxy}, {best}/{len(mask)} pixels match')
    # the head's box (and a little above it, where the helmet's top sits) is cleared outright
    for yy in range(oy - 3, oy + head.height):
        for xx in range(ox - 1, ox + head.width + 1):
            p[xx, yy] = (0, 0, 0, 0)
    for yy in range(oy + head.height, oy + head.height + (3 if i < 2 else 0)):   # and the jaw under it, while he still stands
        for xx in range(ox + 2, ox + head.width - 1):
            p[xx, yy] = (0, 0, 0, 0)
    out_frames.append(f)

u = [f.getbbox() for f in out_frames]
bx0, by0, bx1, by1 = min(b[0] for b in u), min(b[1] for b in u), max(b[2] for b in u), max(b[3] for b in u)
w, h = bx1 - bx0, by1 - by0
sheet = Image.new('RGBA', (w * 4, h))
for i, f in enumerate(out_frames):
    sheet.paste(f.crop((bx0, by0, bx1, by1)), (i * w, 0))
sheet.save('assets/sprites/skel_death.png')
print(f'cell {w}x{h}, anchor ax={AX - bx0} ay={AY - by0}')

"""The hero's 'blade on the shoulder' body: Moonshadow Castle II's hero idle frames (gothicvania-patreon gothic-hero, CC0)
with the sword he holds low taken out, so the page can draw the blade resting on his shoulder in code.
    python tools/build_shoulder.py   ->  assets/sprites/hero_shoulder.png (4 frames of 30x43)
"""
from PIL import Image

W, H, N = 30, 43, 4
src = Image.open('assets/sprites/hero.png').convert('RGBA')
CLOAK_EDGE = (0xed, 0x05, 0x3e)
CLOAK = (0x80, 0x07, 0x35)
ARMOUR = (0x13, 0x0a, 0x1b)
# the gold / brown / leather colours of the blade, guard and hilt
SWORD = {(0xbc, 0x6c, 0x17), (0xff, 0xcc, 0x61), (0x98, 0x3e, 0x1d), (0x67, 0x19, 0x15), (0x69, 0x1a, 0x17), (0xe1, 0x92, 0x4d)}

out = Image.new('RGBA', (W * N, H))
for f in range(N):
    fr = src.crop((f * W, 0, f * W + W, H))
    px = fr.load()
    # where the cloak's left edge is (the blade lies across it lower down)
    edge = next(x for x in range(W) if px[x, 30][3])
    for y in range(H):
        for x in range(W):
            p = px[x, y]
            if not p[3] or p[:3] not in SWORD:
                continue
            if y >= 29 and x <= 9:            # the blade, running down-left across the cloak
                if x < edge:
                    px[x, y] = (0, 0, 0, 0)
                elif x <= edge + 1:
                    px[x, y] = CLOAK_EDGE + (255,)
                else:
                    px[x, y] = CLOAK + (255,)
            elif 23 <= y <= 29 and 9 <= x <= 13:  # the guard and the hand on it
                px[x, y] = ARMOUR + (255,)
    # take out his front forearm and fist (they hang down at his side): the page draws the arm raised, the hand
    # holding the hilt up by his shoulder. Right of the gap between body and arm, everything below the elbow goes.
    for y in range(16, 30):
        if y < 19:
            start = 22
        else:
            start = next((x for x in range(17, W) if not px[x, y][3]), W)
        for x in range(start, W):
            px[x, y] = (0, 0, 0, 0)
    out.paste(fr, (f * W, 0))
out.save('assets/sprites/hero_shoulder.png')
print('saved')

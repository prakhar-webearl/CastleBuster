"""Home screen water strips for the Arena (castle) themes. Mad Max themes keep their road strips.

Per theme: water_back (behind the castle), water_front (over its tracks, clear above the surface)
and dock (the planks the crew walk on). 844 x 150 design units at 2x, anchored to the bottom edge.
MainMenu.tsx hangs water_front 2 units lower so its bob never bares the screen edge: there the
surface is HOME_WATER.surface = SURFACE - 2.
"""
import math
import random
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'assets' / 'backgrounds'
SS = 2          # drawn larger, then reduced, for smooth edges
K = 2 * SS      # pixels per design unit while drawing
W, H = 844 * K, 150 * K
SURFACE, DOCK_TOP = 134, 90   # design units from the bottom edge

# surface light, body, deep, foam (same numbers as WATER_COLORS in engineHtml.ts)
THEMES = {
    'jungle': ((86, 214, 205), (22, 142, 156), (8, 66, 88), (226, 255, 248)),
    'desert': ((104, 222, 226), (24, 150, 178), (10, 78, 112), (240, 255, 250)),
    'snow': ((150, 222, 246), (52, 142, 196), (18, 66, 118), (255, 255, 255)),
    'lava': ((106, 136, 150), (38, 66, 88), (14, 24, 40), (255, 196, 140)),
    'crystal': ((128, 150, 255), (60, 66, 190), (24, 20, 92), (224, 214, 255)),
}
WOOD = {
    'snow': ((196, 168, 140), (160, 130, 104), (108, 82, 62), (58, 42, 32)),
    'lava': ((120, 84, 62), (94, 62, 46), (62, 40, 30), (30, 20, 16)),
}
WOOD_DEFAULT = ((176, 118, 66), (148, 94, 50), (104, 62, 32), (58, 34, 18))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def wave(x, ph, amp, k):
    u = x / K
    return K * amp * (math.sin(u * k + ph) * .7 + math.sin(u * k * 2.3 + ph * 1.7) * .3)


def body(yf, top, bottom, y_end, alpha=lambda t: 255):
    y0 = min(yf(x) for x in range(0, W, 8))
    col = Image.new('RGBA', (1, H))
    for y in range(H):
        t = max(0, min(1, (y - y0) / (y_end - y0)))
        col.putpixel((0, y), mix(top, bottom, t) + (round(alpha(t)),))
    im = col.resize((W, H))
    mask = Image.new('L', (W, H))
    ImageDraw.Draw(mask).polygon([(x, yf(x)) for x in range(0, W + 8, 8)] + [(W + 8, H), (0, H)], fill=255)
    im.putalpha(ImageChops.multiply(im.getchannel('A'), mask))
    return im


def line(im, yf, colour, width, off=0.0):
    layer = Image.new('RGBA', im.size)
    ImageDraw.Draw(layer).line([(x, yf(x) + off * K) for x in range(-8, W + 16, 8)], fill=colour, width=round(width * K), joint='curve')
    im.alpha_composite(layer)


def glints(im, y0, y1, colour, n, seed):
    rnd = random.Random(seed)
    layer = Image.new('RGBA', im.size)
    d = ImageDraw.Draw(layer)
    for _ in range(n):
        y, w, x = rnd.uniform(y0, y1) * K, rnd.uniform(12, 36) * K, rnd.uniform(-20 * K, W)
        d.rounded_rectangle([x, y, x + w, y + 1.7 * K], radius=K, fill=colour + (round(rnd.uniform(50, 115)),))
    im.alpha_composite(layer)


def save(im, name):
    im.resize((W // SS, im.height // SS), Image.LANCZOS).save(OUT / name, 'WEBP', quality=86, alpha_quality=92, method=6)


def make(theme):
    light, mid, deep, foam = THEMES[theme]
    surf = (150 - SURFACE) * K

    far = lambda x: surf - 8 * K + wave(x, .6, 2.4, .026)
    back = body(far, mix(light, foam, .15), mid, H)
    line(back, far, foam + (200,), 1.9)
    save(back, f'water_back_{theme}.webp')

    near = lambda x: surf + wave(x, 2.1, 2.8, .033)
    low = lambda x: surf + 31 * K + wave(x, 4.4, 3.6, .02)
    front = body(near, light, mid, surf + 92 * K, lambda t: min(255, 190 + t * 420))
    glints(front, 150 - SURFACE + 9, 150 - SURFACE + 27, foam, 22, 5)
    front.alpha_composite(body(low, mix(light, mid, .55), deep, H))
    line(front, low, foam + (115,), 1.5)
    glints(front, 150 - SURFACE + 40, 146, foam, 22, 6)
    line(front, near, foam + (235,), 2.5)
    save(front, f'water_front_{theme}.webp')

    wood = WOOD.get(theme, WOOD_DEFAULT)
    dh = DOCK_TOP * K
    dock = Image.new('RGBA', (W, dh))
    d = ImageDraw.Draw(dock)
    rnd = random.Random(4)
    for x in range(28 * K, W, 108 * K):   # posts, standing in the water
        d.rounded_rectangle([x, 14 * K, x + 12 * K, dh], radius=2 * K, fill=wood[2] + (255,))
        d.rectangle([x + 2 * K, 22 * K, x + 4 * K, dh], fill=wood[1] + (255,))
        d.ellipse([x - 7 * K, 59 * K, x + 19 * K, 65 * K], fill=foam + (190,))
    x = 0
    while x < W:
        w = rnd.randint(38, 62) * K
        d.rectangle([x, 0, x + w, 18 * K], fill=mix(wood[0], wood[1], rnd.random()) + (255,))
        grain = mix(wood[1], wood[2], .35) + (255,)
        d.line([x + 6 * K, 6.5 * K, x + w * .6, 6.5 * K], fill=grain, width=K)
        d.line([x + w * .35, 12.5 * K, x + w * .85, 12.5 * K], fill=grain, width=K)
        x += w
        d.line([x, 0, x, 18 * K], fill=wood[2] + (255,), width=round(1.4 * K))
    d.rectangle([0, 18 * K, W, 26 * K], fill=wood[2] + (255,))
    d.rectangle([0, 18 * K, W, 19.5 * K], fill=wood[3] + (255,))
    d.rectangle([0, 0, W, 1.5 * K], fill=mix(wood[0], (255, 240, 210), .5) + (255,))
    save(dock, f'dock_{theme}.webp')


def make_foam():
    # White foam round the floating hull; the app tints it per theme.
    w, h = 200 * K, 18 * K
    im = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(im)
    d.arc([17 * K, -6 * K, w - 17 * K, 17 * K], 12, 168, fill=(255, 255, 255, 140), width=round(1.6 * K))
    rnd = random.Random(2)
    for side in (-1, 1):
        for i in range(8):
            r = rnd.uniform(3.2, 5.4) * K * (1 - .07 * i)
            x = w / 2 + side * (77 * K + i * 2.7 * K)
            y = 6 * K + rnd.uniform(-.8, 1.6) * K
            d.ellipse([x - r * 1.5, y - r * .6, x + r * 1.5, y + r * .6], fill=(255, 255, 255, 235))
    save(im, 'hull_foam.webp')


if __name__ == '__main__':
    make_foam()
    for name in THEMES:
        make(name)

"""Generate the full-width road strips the home screen castle / war rig and crew stand on.

One image per arena look, in the same cartoon style as the backgrounds (thick dark
outlines, flat colours with soft shading). Castle arenas get a dirt road, Mad Max
arenas a cracked asphalt road with a faded centre line.

Run:  python3 -I scripts/generate_home_roads.py
Out:  assets/backgrounds/road_home_<theme>.webp
"""
import os
import random

from PIL import Image, ImageDraw, ImageFilter

W, H = 2400, 300          # final size
SS = 2                    # supersampling for smooth edges
INK = (26, 16, 10, 255)

THEMES = {
    #           verge          verge dark     road           road light     rut            earth          accent
    'jungle':  ((111, 180, 58), (63, 122, 34), (176, 122, 69), (201, 148, 90), (138, 90, 48), (107, 68, 35), (95, 166, 52)),
    'desert':  ((232, 194, 122), (201, 154, 85), (210, 168, 102), (226, 190, 128), (180, 133, 72), (156, 107, 53), (120, 150, 60)),
    'snow':    ((244, 248, 255), (191, 208, 230), (185, 198, 214), (211, 221, 234), (142, 159, 181), (111, 130, 156), (255, 255, 255)),
    'crystal': ((123, 92, 200), (75, 53, 144), (91, 80, 112), (110, 99, 136), (63, 55, 82), (44, 36, 64), (201, 178, 255)),
    'lava':    ((74, 62, 64), (44, 36, 38), (90, 74, 68), (107, 88, 80), (58, 47, 44), (35, 27, 26), (255, 122, 46)),
}
ASPHALT = ((74, 74, 80), (92, 92, 100), (52, 52, 58))


def wave(x, seed, amp, freq):
    import math
    return amp * (math.sin(x * freq + seed) * 0.6 + math.sin(x * freq * 2.7 + seed * 1.9) * 0.4)


def build(theme, madmax):
    rnd = random.Random(hash((theme, madmax)) & 0xFFFF)
    verge, verge_d, road, road_l, rut, earth, accent = THEMES[theme]
    if madmax:
        road, road_l, rut = ASPHALT
    w, h = W * SS, H * SS
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = SS

    top_y = lambda x: 26 * s + wave(x / s, 1.3, 7 * s, 0.012)          # verge top edge
    road_top = lambda x: 66 * s + wave(x / s, 4.1, 4 * s, 0.009)       # verge -> road
    road_bot = lambda x: 222 * s + wave(x / s, 2.2, 4 * s, 0.008)      # road -> front lip
    xs = list(range(0, w + 8 * s, 8 * s))

    # Front earth (bottom band) first, full block
    d.polygon([(0, road_bot(0))] + [(x, road_bot(x)) for x in xs] + [(w, h), (0, h)], fill=earth + (255,))
    # Road surface
    d.polygon([(x, road_top(x)) for x in xs] + [(x, road_bot(x)) for x in reversed(xs)], fill=road + (255,))
    # Lighter middle of the road
    d.polygon([(x, road_top(x) + 40 * s) for x in xs] + [(x, road_bot(x) - 48 * s) for x in reversed(xs)], fill=road_l + (255,))

    if madmax:
        # Faded centre dashes
        cy = lambda x: (road_top(x) + road_bot(x)) / 2
        x = rnd.randint(0, 60) * s
        while x < w:
            L = 120 * s
            if rnd.random() > 0.15:
                pts = [(x, cy(x) - 5 * s), (x + L, cy(x + L) - 5 * s), (x + L - 6 * s, cy(x + L) + 5 * s), (x - 6 * s, cy(x) + 5 * s)]
                d.polygon(pts, fill=(196, 156, 74, 255))
            x += L + 110 * s
        # Cracks
        for _ in range(26):
            x0 = rnd.randint(0, w)
            y0 = rnd.randint(int(road_top(x0) + 12 * s), int(road_bot(x0) - 12 * s))
            pts = [(x0, y0)]
            for _ in range(rnd.randint(3, 5)):
                x0 += rnd.randint(-14, 30) * s
                y0 += rnd.randint(-10, 10) * s
                pts.append((x0, y0))
            d.line(pts, fill=(34, 34, 38, 255), width=3 * s, joint='curve')
        # Oil stains
        for _ in range(9):
            x0 = rnd.randint(0, w)
            y0 = rnd.randint(int(road_top(x0) + 24 * s), int(road_bot(x0) - 30 * s))
            rx, ry = rnd.randint(30, 60) * s, rnd.randint(8, 14) * s
            d.ellipse([x0 - rx, y0 - ry, x0 + rx, y0 + ry], fill=(58, 58, 64, 255))
    else:
        # Wheel ruts
        for off in (78, 168):
            d.line([(x, road_top(0) + off * s + wave(x / s, off, 3 * s, 0.01)) for x in xs], fill=rut + (255,), width=10 * s, joint='curve')
            d.line([(x, road_top(0) + off * s + 6 * s + wave(x / s, off, 3 * s, 0.01)) for x in xs], fill=road_l + (255,), width=3 * s, joint='curve')
        # Pebbles
        for _ in range(140):
            x0 = rnd.randint(0, w)
            y0 = rnd.randint(int(road_top(x0) + 8 * s), int(road_bot(x0) - 8 * s))
            r = rnd.randint(3, 8) * s
            d.ellipse([x0 - r, y0 - r * 0.7, x0 + r, y0 + r * 0.7], fill=rut + (255,), outline=INK, width=max(1, int(1.5 * s)))

    # Soft texture blotches on the road
    tex = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    td = ImageDraw.Draw(tex)
    for _ in range(260):
        x0 = rnd.randint(0, w)
        y0 = rnd.randint(int(road_top(x0)), int(road_bot(x0)))
        rx, ry = rnd.randint(14, 50) * s, rnd.randint(4, 12) * s
        shade = (0, 0, 0, 22) if rnd.random() < 0.6 else (255, 255, 255, 18)
        td.ellipse([x0 - rx, y0 - ry, x0 + rx, y0 + ry], fill=shade)
    tex = tex.filter(ImageFilter.GaussianBlur(4 * s))
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).polygon([(x, road_top(x)) for x in xs] + [(x, road_bot(x)) for x in reversed(xs)], fill=255)
    img.paste(Image.alpha_composite(img, tex), (0, 0), mask)
    d = ImageDraw.Draw(img)

    # Front lip: stones / curb along the road's front edge
    x = 0
    while x < w:
        sw = rnd.randint(34, 62) * s
        y = road_bot(x + sw / 2)
        sh = rnd.randint(14, 22) * s
        d.rounded_rectangle([x, y - sh * 0.35, x + sw, y + sh * 0.65], radius=8 * s,
                            fill=(rut if not madmax else (110, 104, 98)) + (255,), outline=INK, width=3 * s)
        x += sw - 2 * s
    # Darker earth shading under the lip
    d.polygon([(x2, road_bot(x2) + 16 * s) for x2 in xs] + [(w, h), (0, h)], fill=tuple(int(c * 0.82) for c in earth) + (255,))
    for _ in range(40):
        x0 = rnd.randint(0, w)
        y0 = rnd.randint(int(road_bot(x0) + 28 * s), h - 10 * s)
        rx = rnd.randint(8, 18) * s
        d.ellipse([x0 - rx, y0 - rx * 0.6, x0 + rx, y0 + rx * 0.6], fill=tuple(int(c * 0.65) for c in earth) + (255,))

    # Back verge (grass / sand / snow / crystal / rock) with dark outline
    d.polygon([(x, top_y(x)) for x in xs] + [(x, road_top(x)) for x in reversed(xs)], fill=verge + (255,))
    d.polygon([(x, road_top(x) - 12 * s) for x in xs] + [(x, road_top(x) + 2 * s) for x in reversed(xs)], fill=verge_d + (255,))
    d.line([(x, top_y(x)) for x in xs], fill=INK, width=4 * s, joint='curve')
    d.line([(x, road_top(x)) for x in xs], fill=INK, width=3 * s, joint='curve')

    # Tufts / shards along the verge top
    x = rnd.randint(10, 60) * s
    while x < w:
        y = top_y(x) + 2 * s
        if theme == 'crystal':
            hgt = rnd.randint(16, 30) * s
            d.polygon([(x - 7 * s, y), (x, y - hgt), (x + 7 * s, y)], fill=accent + (255,), outline=INK, width=2 * s)
        elif theme == 'snow':
            r = rnd.randint(10, 18) * s
            d.ellipse([x - r, y - r * 0.8, x + r, y + r * 0.5], fill=accent + (255,), outline=(120, 140, 170, 255), width=2 * s)
        elif theme == 'lava':
            r = rnd.randint(6, 12) * s
            d.polygon([(x - r, y), (x - r * 0.3, y - r * 1.4), (x + r * 0.6, y - r * 0.9), (x + r, y)], fill=verge_d + (255,), outline=INK, width=2 * s)
        else:
            blade = [(x - 10 * s, y), (x - 6 * s, y - 16 * s), (x - 2 * s, y - 4 * s), (x + 2 * s, y - 20 * s),
                     (x + 5 * s, y - 4 * s), (x + 10 * s, y - 14 * s), (x + 12 * s, y)]
            d.polygon(blade, fill=accent + (255,), outline=INK, width=2 * s)
        x += rnd.randint(70, 160) * s

    if theme == 'lava':
        # Glowing cracks in the verge and the earth band
        for _ in range(30):
            x0 = rnd.randint(0, w)
            band = rnd.random() < 0.5
            y0 = rnd.randint(int(top_y(x0) + 10 * s), int(road_top(x0) - 6 * s)) if band else rnd.randint(int(road_bot(x0) + 24 * s), h - 12 * s)
            pts = [(x0, y0)]
            for _ in range(3):
                x0 += rnd.randint(6, 22) * s
                y0 += rnd.randint(-6, 6) * s
                pts.append((x0, y0))
            d.line(pts, fill=(255, 140, 40, 255), width=3 * s, joint='curve')

    return img.resize((W, H), Image.LANCZOS)


def main():
    out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'backgrounds')
    for theme in THEMES:
        for madmax in (False, True):
            if madmax and theme == 'desert':
                continue
            name = ('madmax_' if madmax else '') + theme
            img = build(theme, madmax)
            path = os.path.join(out, f'road_home_{name}.webp')
            img.save(path, 'WEBP', quality=86, method=6)
            print(name, os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    main()

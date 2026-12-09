"""Build the war rig roof caps (the "B++" roof): steel caps that sit on the top box of a
deck column once that column is 3+ floors tall and its 3rd-floor box is steel or better.

Kinds: spike, horn_l, horn_r, lamp, exhaust, tower. Each sprite is drawn in the rig's hull
pixel space (box is 116 px wide) with PAD_X px of room on each side (for the horns) and
UP px above the box top (for the tower flag); the box top sits UP px below the sprite top.

Run:  python3 -I scripts/build_rig_caps.py
Out:  assets/cars/rig_cap_*.png (app) and src/game/rigCapSprites.ts (battle engine)
"""
import base64
import io
import json
import os

from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..')
BOX_W = 116
PAD_X = 56
UP = 200
DOWN = 16
W, H = BOX_W + 2 * PAD_X, UP + DOWN
EXPORT = 2          # exported px per hull px
SS = 4              # supersampling while drawing
OL = (36, 22, 12, 255)
KINDS = ['spike', 'horn_l', 'horn_r', 'lamp', 'exhaust', 'tower']


class Pen:
    """Draws in hull px on a supersampled canvas."""

    def __init__(self):
        self.im = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def p(self, pts):
        return [(x * SS, y * SS) for x, y in pts]

    def b(self, box):
        return [v * SS for v in box]

    def poly(self, pts, fill=None, outline=None, width=0):
        self.d.polygon(self.p(pts), fill=fill)
        if outline:
            pp = self.p(pts)
            self.d.line(pp + [pp[0]], fill=outline, width=int(width * SS), joint='curve')

    def rect(self, box, fill=None, outline=None, width=0):
        self.d.rectangle(self.b(box), fill=fill, outline=outline, width=int(width * SS))

    def rrect(self, box, r, fill=None, outline=None, width=0):
        self.d.rounded_rectangle(self.b(box), radius=r * SS, fill=fill, outline=outline, width=int(width * SS))

    def ellipse(self, box, fill=None, outline=None, width=0):
        self.d.ellipse(self.b(box), fill=fill, outline=outline, width=int(width * SS))

    def line(self, pts, fill, width):
        self.d.line(self.p(pts), fill=fill, width=int(width * SS))

    def glow(self, cx, cy, rings):
        layer = Image.new('RGBA', self.im.size, (0, 0, 0, 0))
        g = ImageDraw.Draw(layer)
        for r, col in rings:
            g.ellipse(self.b([cx - r, cy - r, cx + r, cy + r]), fill=col)
        self.im.alpha_composite(layer)
        self.d = ImageDraw.Draw(self.im)

    def rivets(self, x0, x1, y, step=20, r=3):
        x = x0
        while x <= x1:
            self.ellipse([x - r, y - r, x + r, y + r], fill=(205, 210, 214, 255), outline=OL, width=1.5)
            x += step


def draw_cap(kind):
    pen = Pen()
    x, y = PAD_X, UP
    x0, x1 = x - 8, x + BOX_W + 8
    m = (x0 + x1) / 2
    L = (132, 141, 148, 255)
    R = (84, 92, 99, 255)
    LIGHT = (178, 186, 192, 255)
    DARK = (52, 58, 64, 255)

    # soft shadow the eave casts on the box
    pen.glow(0, 0, [])
    shadow = Image.new('RGBA', pen.im.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rectangle(pen.b([x + 4, y + 6, x + BOX_W - 4, y + 15]), fill=(0, 0, 0, 70))
    pen.im.alpha_composite(shadow)
    pen.d = ImageDraw.Draw(pen.im)

    # eave band with hazard stripes
    pen.rect([x0, y - 7, x1, y + 7], fill=(38, 32, 28, 255))
    i = 0
    xx = x0 + 4
    while xx < x1 - 6:
        if i % 2 == 0:
            pen.poly([(xx, y + 6), (xx + 8, y + 6), (xx + 14, y - 6), (xx + 6, y - 6)], fill=(245, 186, 44, 255))
        xx += 13
        i += 1
    pen.rect([x0, y - 7, x1, y + 7], outline=OL, width=3)

    if kind == 'tower':
        pen.rect([x0 + 10, y - 62, x1 - 10, y - 7], fill=(118, 70, 36, 255), outline=OL, width=5)
        for yy in (y - 48, y - 34, y - 20):
            pen.line([(x0 + 14, yy), (x1 - 14, yy)], fill=(96, 56, 28, 255), width=2)
        pen.rect([x0 + 22, y - 52, x1 - 22, y - 34], fill=(26, 34, 40, 255), outline=OL, width=3)
        pen.rect([x0 + 22, y - 52, x1 - 22, y - 47], fill=(255, 206, 86, 255))
        pen.rect([x0 + 2, y - 18, x1 - 2, y - 13], fill=DARK, outline=OL, width=2)
        xx = x0 + 8
        while xx < x1 - 4:
            pen.line([(xx, y - 18), (xx, y - 8)], fill=OL, width=3)
            xx += 16
        pen.poly([(x0 - 4, y - 60), (m, y - 60), (m, y - 102)], fill=L)
        pen.poly([(m, y - 60), (x1 + 4, y - 60), (m, y - 102)], fill=R)
        pen.poly([(x0 - 4, y - 60), (x1 + 4, y - 60), (m, y - 102)], outline=OL, width=5)
        pen.rivets(x0 + 8, x1 - 8, y - 66)
        # periscope
        pen.rect([x1 - 28, y - 96, x1 - 20, y - 74], fill=DARK, outline=OL, width=2)
        pen.rect([x1 - 34, y - 102, x1 - 14, y - 94], fill=DARK, outline=OL, width=2)
        pen.rect([x1 - 32, y - 100, x1 - 26, y - 96], fill=(120, 210, 240, 255))
        # flag pole, beacon, emblem flag
        pen.line([(m, y - 104), (m, y - 182)], fill=OL, width=6)
        pen.ellipse([m - 7, y - 192, m + 7, y - 178], fill=(255, 70, 50, 255), outline=OL, width=3)
        pen.poly([(m + 3, y - 174), (m + 80, y - 158), (m + 3, y - 136)], fill=(208, 64, 32, 255), outline=OL, width=4)
        pen.ellipse([m + 20, y - 166, m + 40, y - 146], fill=(245, 186, 44, 255), outline=OL, width=3)
        pen.ellipse([m + 26, y - 160, m + 34, y - 152], fill=(208, 64, 32, 255))
        return pen.im

    # two-tone pitched cap with plate seams + ridge light
    pen.poly([(x0, y - 7), (m, y - 7), (m, y - 54), (x0 + 10, y - 30)], fill=L)
    pen.poly([(m, y - 7), (x1, y - 7), (x1 - 10, y - 30), (m, y - 54)], fill=R)
    pen.line([(x0 + 22, y - 10), (m - 6, y - 46)], fill=DARK, width=2)
    pen.line([(x1 - 22, y - 10), (m + 6, y - 46)], fill=OL, width=2)
    pen.line([(x0 + 12, y - 28), (m - 2, y - 50)], fill=LIGHT, width=3)
    pen.poly([(x0, y - 7), (x1, y - 7), (x1 - 10, y - 30), (m, y - 54), (x0 + 10, y - 30)], outline=OL, width=5)
    pen.rivets(x0 + 14, x1 - 14, y - 16)

    if kind in ('spike', 'horn_l', 'horn_r', 'exhaust'):
        pen.poly([(m - 11, y - 52), (m + 11, y - 52), (m, y - 96)], fill=(206, 212, 216, 255), outline=OL, width=4)
        pen.line([(m - 4, y - 56), (m - 1, y - 86)], fill=(240, 244, 246, 255), width=3)
        pen.rect([m - 13, y - 58, m + 13, y - 50], fill=DARK, outline=OL, width=3)
    if kind == 'horn_l':
        pen.poly([(x0 + 22, y - 36), (x0 - 4, y - 46), (x0 - 26, y - 58), (x0 - 46, y - 80), (x0 - 36, y - 54),
                  (x0 - 16, y - 34), (x0 + 16, y - 18)], fill=(232, 222, 198, 255), outline=OL, width=4)
        pen.line([(x0 + 8, y - 36), (x0 - 28, y - 60)], fill=(250, 244, 228, 255), width=3)
        pen.ellipse([x0 + 6, y - 38, x0 + 24, y - 20], fill=(150, 120, 60, 255), outline=OL, width=3)
    if kind == 'horn_r':
        pen.poly([(x1 - 22, y - 36), (x1 + 4, y - 46), (x1 + 26, y - 58), (x1 + 46, y - 80), (x1 + 36, y - 54),
                  (x1 + 16, y - 34), (x1 - 16, y - 18)], fill=(232, 222, 198, 255), outline=OL, width=4)
        pen.line([(x1 - 8, y - 36), (x1 + 28, y - 60)], fill=(250, 244, 228, 255), width=3)
        pen.ellipse([x1 - 24, y - 38, x1 - 6, y - 20], fill=(150, 120, 60, 255), outline=OL, width=3)
    if kind == 'lamp':
        pen.glow(m, y - 78, [(34, (255, 220, 110, 35)), (24, (255, 220, 110, 55)), (16, (255, 220, 110, 80))])
        pen.rect([m - 5, y - 62, m + 5, y - 50], fill=DARK, outline=OL, width=2)
        pen.rrect([m - 16, y - 90, m + 16, y - 62], 6, fill=DARK, outline=OL, width=3)
        pen.ellipse([m - 11, y - 85, m + 11, y - 67], fill=(255, 226, 120, 255), outline=OL, width=2)
    if kind == 'exhaust':
        pen.rect([x0 + 18, y - 80, x0 + 30, y - 24], fill=(70, 62, 58, 255), outline=OL, width=3)
        pen.rect([x0 + 14, y - 86, x0 + 34, y - 78], fill=(50, 44, 40, 255), outline=OL, width=3)
        for ox, oy, r, a in ((24, -104, 12, 150), (34, -124, 16, 110), (48, -148, 20, 70)):
            pen.glow(x0 + ox, y + oy, [(r, (200, 196, 190, a))])
    return pen.im


def main():
    uris = {}
    for kind in KINDS:
        im = draw_cap(kind).resize((W * EXPORT, H * EXPORT), Image.LANCZOS)
        path = os.path.join(ROOT, 'assets', 'cars', f'rig_cap_{kind}.png')
        im.save(path, optimize=True)
        buf = io.BytesIO()
        im.save(buf, 'WEBP', lossless=True)
        uris[f'cap_{kind}'] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
    geom = {'padX': PAD_X, 'up': UP, 'w': W, 'h': H}
    with open(os.path.join(ROOT, 'src', 'game', 'rigCapSprites.ts'), 'w') as f:
        f.write('// Generated by scripts/build_rig_caps.py: war rig roof caps for the battle engine.\n')
        f.write('/* eslint-disable */\n')
        f.write(f'export const RIG_CAP_GEOM = {json.dumps(geom)};\n')
        f.write('export const RIG_CAP_URIS: Record<string, string> = {\n')
        for k, v in uris.items():
            f.write(f'  {k}: "{v}",\n')
        f.write('};\n')
    print('ok', geom)


if __name__ == '__main__':
    main()

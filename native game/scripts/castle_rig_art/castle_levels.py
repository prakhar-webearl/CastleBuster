"""Six castle levels from one painted reference: every level keeps the full castle design
(battlements, balconies, barred windows, towers, wings) and only the material changes.

usage: python3 castle_levels.py <ref.webp> <project dir> <out preview.png> [parts dir]
"""
import colorsys
import os
import sys
from collections import deque

from PIL import Image, ImageDraw

REF, PROJ, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
PARTS_DIR = sys.argv[4] if len(sys.argv) > 4 else None
sys.path.insert(0, os.path.join(PROJ, 'scripts'))
import build_war_rig_levels as R  # noqa: E402

ORIG = Image.open(REF).convert('RGBA')
_opx = ORIG.load()

X0, CW = 287, 245.2
COLS_X = [round(X0 + CW * i) for i in range(6)]
ROWS_Y = {0: (1399, 1616), 1: (1172, 1399), 2: (945, 1172)}
BOX_W, BOX_H = 116, 113
EXPORT = 2
SC = BOX_W * EXPORT / CW

LEVELS = ['wood', 'iron', 'steel', 'brickwood', 'brick', 'stone']
LEVEL_NAMES = {'wood': '1. Wood', 'iron': '2. Wood + Iron', 'steel': '3. Wood + Iron + Steel border',
               'brickwood': '4. Brick + Wood', 'brick': '5. Brick', 'stone': '6. Stone'}

# ---- material recolour ------------------------------------------------------------------
# Source classes: 'cream' (sandstone), 'grey' (grey stone, iron bars, spikes), 'wood'.
# Target materials as (hue deg, saturation, value scale).
MAT = {
    'wood':       (27, 0.58, 0.70),
    'wood_dark':  (26, 0.70, 0.60),
    'iron':       (215, 0.10, 0.58),
    'steel':      (208, 0.20, 0.92),
    'cream':      (32, 0.32, 1.00),
    'stone':      (35, 0.07, 0.82),
}
# level -> what each source class becomes (None = keep as painted)
LEVEL_MAP = {
    'wood':      {'cream': 'wood', 'greystone': 'wood_dark', 'iron': 'wood_dark', 'wood': None},
    'iron':      {'cream': 'wood', 'greystone': 'wood_dark', 'iron': 'iron', 'wood': None},
    'steel':     {'cream': 'wood', 'greystone': 'steel', 'iron': 'iron', 'wood': None},
    'brickwood': {'cream': None, 'greystone': 'wood_dark', 'iron': 'iron', 'wood': None},
    'brick':     {'cream': None, 'greystone': 'cream', 'iron': 'iron', 'wood': 'cream'},
    'stone':     {'cream': 'stone', 'greystone': 'stone', 'iron': 'iron', 'wood': 'stone'},
}
# value scale needed per source class so each lands on the target's usual brightness
SRC_V = {'cream': 0.92, 'greystone': 0.82, 'iron': 0.55, 'wood': 0.60}
TGT_V = {'wood': 0.56, 'wood_dark': 0.46, 'iron': 0.42, 'steel': 0.74, 'cream': 0.90, 'stone': 0.76}


# Areas of the reference whose light grey is stone/steel framing (pillars, tower bands);
# grey anywhere else is iron (bars, spikes, bolts).
GREYSTONE_BOXES = [
    (532, 1399, 777, 1616), (1023, 1399, 1268, 1616), (1023, 945, 1268, 1172), (1268, 945, 1513, 1172),
    (532, 180, 777, 1172), (1023, 222, 1268, 945),
    (312, 620, 532, 1009), (777, 400, 1023, 791), (1268, 400, 1513, 782),
]


def in_greystone(x, y):
    for x0, y0, x1, y1 in GREYSTONE_BOXES:
        if x0 <= x < x1 and y0 <= y < y1:
            return True
    return False


def classify(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    hd = h * 360
    if v < 0.26:
        return None                    # outline / deep shadow
    if 50 <= hd <= 140 and 0.08 <= s <= 0.45:
        return None                    # green roof
    if s >= 0.52:
        return 'wood'
    if s < 0.2:
        return 'grey'
    return 'cream' if v >= 0.55 else 'wood'


def recolour(level):
    m = LEVEL_MAP[level]
    im = ORIG.copy()
    px = im.load()
    w, h = im.size
    cache = {}
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            c = classify(r, g, b)
            if c == 'grey':
                v0 = max(r, g, b) / 255
                if v0 >= 0.45 and in_greystone(x, y):
                    c = 'greystone'
                elif v0 >= 0.80 and max(r, g, b) - min(r, g, b) > 6 and r >= b:
                    c = 'cream'          # warm highlight on sandstone, not metal
                else:
                    c = 'iron'
            key = (r, g, b, c)
            if key in cache:
                px[x, y] = cache[key] + (a,)
                continue
            tgt = m.get(c) if c else None
            if not tgt:
                cache[key] = (r, g, b)
                continue
            th, ts, _ = MAT[tgt]
            _, s0, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            nv = min(1.0, v * TGT_V[tgt] / SRC_V[c])
            # keep a little of the painted saturation variation
            ns = max(0.0, min(1.0, ts * (0.75 + 0.5 * min(1.0, s0 / 0.4))))
            nr, ng, nb = colorsys.hsv_to_rgb(th / 360, ns, nv)
            out = (round(nr * 255), round(ng * 255), round(nb * 255))
            cache[key] = out
            px[x, y] = out + (a,)
    return im


# ---- cutting ----------------------------------------------------------------------------
CELL_BOX = {(1, 2): (540, 947, 771, 1170)}


def _dark(x0, y0, x1, y1):
    n = d = 0
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = _opx[x, y]
            n += 1
            if a < 128 or r + g + b < 190:
                d += 1
    return d / max(1, n)


def trimmed(col, row):
    if (col, row) in CELL_BOX:
        return CELL_BOX[(col, row)]
    x0, x1 = COLS_X[col] - 4, COLS_X[col + 1] + 4
    y0, y1 = ROWS_Y[row]
    for _ in range(18):
        if _dark(x0, y0 + 20, x0 + 1, y1 - 20) > 0.55: x0 += 1
        else: break
    for _ in range(18):
        if _dark(x1 - 1, y0 + 20, x1, y1 - 20) > 0.55: x1 -= 1
        else: break
    for _ in range(8):
        if _dark(x0 + 10, y0, x1 - 10, y0 + 1) > 0.85: y0 += 1
        else: break
    for _ in range(14):
        if _dark(x0 + 10, y1 - 1, x1 - 10, y1) > 0.6: y1 -= 1
        else: break
    return x0, y0, x1, y1


def wall_tile(src):
    t = src.crop((70, 975, 290, 1150)).convert('RGBA')
    t = t.resize((round(t.width * SC), round(t.height * SC)), Image.LANCZOS)
    px = t.load()
    for y in range(t.height):
        for x in range(t.width):
            r, g, b, a = px[x, y]
            px[x, y] = (int(r * 0.50), int(g * 0.45), int(b * 0.42), 255)
    return t


def fill_joints(im, tile, thresh=250):
    w, h = im.size
    px = im.load()
    tp = tile.load()
    zone = lambda x, y: y < h * 0.30 or x < w * 0.07 or x > w * 0.93 or y > h * 0.94
    dark = lambda x, y: zone(x, y) and sum(px[x, y][:3]) < thresh
    hit = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if dark(x, y) and not hit[y * w + x]:
                hit[y * w + x] = 1; q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if dark(x, y) and not hit[y * w + x]:
                hit[y * w + x] = 1; q.append((x, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not hit[ny * w + nx] and dark(nx, ny):
                hit[ny * w + nx] = 1; q.append((nx, ny))
    ink = (44, 28, 20, 255)
    out = im.copy()
    po = out.load()
    for y in range(h):
        for x in range(w):
            if hit[y * w + x]:
                edge = any(0 <= x + dx < w and 0 <= y + dy < h and not hit[(y + dy) * w + x + dx]
                           for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                po[x, y] = ink if edge else tp[x % tile.width, y % tile.height]
    return out


# Six block kinds (the reference's own blocks), each in every level's material.
KIND_CELLS = {
    'A': (0, 0),   # battlement wall with arrow slits
    'B': (1, 0),   # framed crate (pillars + merlon cap)
    'C': (4, 1),   # spiked balcony with barred window
    'D': (1, 1),   # plank crate with stakes
    'E': (3, 1),   # wall panel with diagonal brace
    'T': (1, 2),   # tower block with arched window
}
# Which kind sits in each deck slot (rows bottom -> top), copied from the reference.
SLOT_KINDS = [
    ['A', 'B', 'A', 'B', 'A'],
    ['C', 'D', 'C', 'E', 'C'],
    ['C', 'T', 'C', 'B', 'B'],
    ['E', 'C', 'B', 'D', 'C'],
    ['T', 'B', 'C', 'B', 'T'],
]


INK = (40, 26, 18, 255)


def iron_brackets(im):
    """Level 2: iron corner brackets + rivets on a box (iron here and there, no steel cover)."""
    w, h = im.size
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    arm, t = 40, 12
    dark, mid, hi = (30, 30, 32, 255), (56, 56, 58, 255), (104, 104, 106, 255)
    for cx, cy, sx, sy in ((3, 3, 1, 1), (w - 4, 3, -1, 1), (3, h - 4, 1, -1), (w - 4, h - 4, -1, -1)):
        for pts in (
            [(cx, cy), (cx + sx * arm, cy), (cx + sx * arm, cy + sy * t), (cx + sx * t, cy + sy * t),
             (cx + sx * t, cy + sy * arm), (cx, cy + sy * arm)],
        ):
            d.polygon(pts, fill=mid, outline=INK)
            d.line([pts[0], pts[1]], fill=hi, width=2)
        for rx, ry in ((cx + sx * (arm - 9), cy + sy * 6), (cx + sx * 6, cy + sy * (arm - 9)), (cx + sx * 6, cy + sy * 6)):
            d.ellipse([rx - 3.5, ry - 3.5, rx + 3.5, ry + 3.5], fill=hi, outline=dark)
    out = im.copy()
    out.alpha_composite(lay)
    return out


def steel_cover(im, b_box):
    """Level 3: the steel pillars of the framed crate laid over the box sides (steel cover on all)."""
    w, h = im.size
    pw = round(w * 0.20)
    out = im.copy()
    out.alpha_composite(b_box.crop((0, 0, pw, h)), (0, 0))
    out.alpha_composite(b_box.crop((w - pw, 0, w, h)), (w - pw, 0))
    # steel rim along the top and bottom between the pillars
    d = ImageDraw.Draw(out)
    for y0, y1 in ((0, 9), (h - 10, h)):
        d.rectangle([pw - 2, y0, w - pw + 2, y1], fill=(150, 162, 178, 255), outline=INK)
        for x in range(pw + 12, w - pw - 6, 26):
            d.ellipse([x - 3, (y0 + y1) / 2 - 3, x + 3, (y0 + y1) / 2 + 3], fill=(214, 222, 232, 255), outline=(70, 76, 86, 255))
    return out


def make_boxes(src, level):
    tile = wall_tile(src)
    out = {}
    for k, (c, r) in KIND_CELLS.items():
        im = src.crop(trimmed(c, r))
        solid = Image.new('RGBA', im.size, (52, 40, 34, 255))
        solid.alpha_composite(im)
        out[k] = fill_joints(solid.resize((BOX_W * EXPORT, BOX_H * EXPORT), Image.LANCZOS), tile)
    if level == 'iron':
        out = {k: iron_brackets(v) for k, v in out.items()}
    elif level == 'steel':
        out = {k: (v if k == 'B' else steel_cover(v, out['B'])) for k, v in out.items()}
    return out


# ---- tank base per level -------------------------------------------------------------------
HULL_MAP = {   # hull body (army green) -> material; wheels/track grey -> material
    'wood':      ('wood', 'wood_dark'),
    'iron':      ('wood', 'iron'),
    'steel':     ('steel', 'iron'),
    'brickwood': ('wood_dark', 'iron'),
    'brick':     ('cream', 'iron'),
    'stone':     ('stone', 'iron'),
}
HULL_TGT_V = {'wood': 0.60, 'wood_dark': 0.48, 'iron': 0.40, 'steel': 0.66, 'cream': 0.78, 'stone': 0.64}


def recolour_hull(img, level):
    body_t, gear_t = HULL_MAP[level]
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            hd = h * 360
            if 160 <= hd <= 210 and s > 0.35:            # cyan lights -> warm lantern glow
                nr, ng, nb = colorsys.hsv_to_rgb(38 / 360, 0.75, min(1, v * 1.05))
            elif y > out.height * 0.63 and v > 0.16 and s < 0.3:   # wheels, sprocket, idler
                th, ts, _ = MAT[gear_t]
                nr, ng, nb = colorsys.hsv_to_rgb(th / 360, ts, min(1, v * HULL_TGT_V[gear_t] / 0.40))
            elif 40 <= hd <= 160 and 0.04 <= s <= 0.3 and v > 0.16:   # army green body
                th, ts, _ = MAT[body_t]
                nr, ng, nb = colorsys.hsv_to_rgb(th / 360, ts, min(1, v * HULL_TGT_V[body_t] / 0.40))
            elif s < 0.1 and 0.16 < v < 0.75:              # grey wheels, hubs
                th, ts, _ = MAT[gear_t]
                nr, ng, nb = colorsys.hsv_to_rgb(th / 360, ts, min(1, v * HULL_TGT_V[gear_t] / 0.40))
            else:
                continue
            px[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), a)
    return out


CAP_SRC = {
    'big_l': (532, 180, 777, 945),
    'big_r': (1023, 222, 1268, 945),
    'turret_m': (777, 400, 1023, 791),
    'turret_r': (1268, 400, 1513, 782),
    'turret_l': (312, 620, 532, 1009),
}
CAP_ART = {'tower': ('turret_m', False), 'lamp': ('big_l', False), 'exhaust': ('big_r', False),
           'horn_l': ('turret_l', False), 'horn_r': ('turret_r', False), 'spike': ('turret_r', True)}


def make_caps(src):
    art = {}
    for key, (x0, y0, x1, y1) in CAP_SRC.items():
        im = src.crop((x0, y0, x1, y1))
        full = Image.new('RGBA', (round(CW), im.height), (0, 0, 0, 0))
        full.alpha_composite(im, ((round(CW) - im.width) // 2 if x1 - x0 < CW - 2 else 0, 0))
        art[key] = full.resize((round(full.width * SC), round(full.height * SC)), Image.LANCZOS)
    return {k: (art[a].transpose(Image.FLIP_LEFT_RIGHT) if f else art[a]) for k, (a, f) in CAP_ART.items()}


WING_POLY = {
    'l': [(0, 925), (314, 925), (314, 1230), (58, 1168), (0, 965)],
    'r': [(1509, 925), (1892, 925), (1892, 965), (1834, 1168), (1509, 1230)],
}


def make_wings(src):
    out = {}
    for side, poly in WING_POLY.items():
        mask = Image.new('L', src.size, 0)
        ImageDraw.Draw(mask).polygon(poly, fill=255)
        im = src.copy()
        im.putalpha(Image.composite(src.getchannel('A'), Image.new('L', src.size, 0), mask))
        xs = [p[0] for p in poly]; ys = [p[1] for p in poly]
        box = (min(xs), min(ys), max(xs), max(ys))
        im = im.crop(box)
        bb = im.getchannel('A').getbbox()
        im = im.crop(bb)
        x_in = (box[0] + bb[2]) if side == 'l' else (box[0] + bb[0])
        y_top = box[1] + bb[1]
        im = im.resize((round(im.width * SC), round(im.height * SC)), Image.LANCZOS)
        inner_ref = (x_in - 287) if side == 'l' else (1513 - x_in)
        out[side] = dict(img=im, tuck=round(inner_ref * SC), drop=round((945 - y_top) * SC))
    return out


def cap_kinds(heights, capped):
    cs = [c for c in range(5) if capped[c]]
    out = {}
    if not cs:
        return out
    tallest = max(heights[c] for c in cs)
    tower = sorted([c for c in cs if heights[c] == tallest], key=lambda c: (abs(c - 2), c))[0]
    for c in cs:
        out[c] = ('tower' if c == tower else 'horn_l' if c == 0 else 'horn_r' if c == 4
                  else 'lamp' if c == tower - 1 else 'exhaust' if c == tower + 1 else 'spike')
    return out


def compose(filled, boxes, caps, wings, level):
    """filled: list of 25 bools (slot order col + row*5)."""
    hull = recolour_hull(Image.open(os.path.join(PROJ, 'assets', 'cars', 'rig_hull_5.png')).convert('RGBA'), level)
    hull = hull.resize((hull.width * EXPORT, hull.height * EXPORT), Image.LANCZOS)
    sc = R.SCALE * EXPORT
    head = 1500
    can = Image.new('RGBA', (hull.width + 800, hull.height + head), (0, 0, 0, 0))
    ox = 400
    can.alpha_composite(hull, (ox, head))
    heights = [0] * 5
    for i, f in enumerate(filled):
        if f:
            heights[i % 5] = max(heights[i % 5], i // 5 + 1)
    capped = [h >= 3 for h in heights]
    kinds = cap_kinds(heights, capped)
    bw = boxes['A'].width
    present = [c for c in range(5) if heights[c] > 0]
    for side, c in (('l', present[0] if present else None), ('r', present[-1] if present else None)):
        if c is None or heights[c] < 2:
            continue
        row = min(heights[c] - 1, 2)
        w = wings[side]
        x = ox + round((R.COL0 + c * R.B - 5) * sc)
        ytop = head + round((R.DECK_Y - (row + 1) * R.B) * sc) - w['drop']
        wx = x - w['img'].width + w['tuck'] if side == 'l' else x + bw - w['tuck']
        can.alpha_composite(w['img'], (wx, ytop))
    later = []
    for i, f in enumerate(filled):
        if not f:
            continue
        col, row = i % 5, i // 5
        im = boxes[SLOT_KINDS[row][col]]
        x = ox + round((R.COL0 + col * R.B - 5) * sc)
        ybot = head + round((R.DECK_Y - row * R.B) * sc)
        can.alpha_composite(im, (x, ybot - im.height))
        if row == heights[col] - 1 and capped[col]:
            cap = caps[kinds[col]]
            later.append((cap, x + (im.width - cap.width) // 2, ybot - im.height - cap.height + 2))
    for cap, cx, cy in later:
        can.alpha_composite(cap, (cx, max(0, cy)))
    return can.crop(can.getchannel('A').getbbox())


def main():
    bg = (90, 52, 28, 255)
    full = [True] * 15
    rigs = []
    for lv in LEVELS:
        src = recolour(lv)
        boxes = make_boxes(src, lv)
        caps = make_caps(src)
        wings = make_wings(src)
        r = compose(full, boxes, caps, wings, lv)
        r = r.resize((r.width * 2 // 5, r.height * 2 // 5), Image.LANCZOS)
        rigs.append((LEVEL_NAMES[lv], r, boxes))
        if PARTS_DIR:
            d = os.path.join(PARTS_DIR, lv)
            os.makedirs(d, exist_ok=True)
            for k, im in boxes.items():
                im.save(os.path.join(d, f'box_{k}.png'))
            for k, im in caps.items():
                im.save(os.path.join(d, f'cap_{k}.png'))
            for k, wv in wings.items():
                wv['img'].save(os.path.join(d, f'wing_{k}.png'))
        print('done', lv, flush=True)
    cw = max(r.width for _, r, _ in rigs)
    ch = max(r.height for _, r, _ in rigs)
    cols, pad = 2, 30
    rowh = ch + 110
    sheet = Image.new('RGBA', (cols * (cw + pad) + pad, 3 * rowh + pad), bg)
    d = ImageDraw.Draw(sheet)
    for i, (name, r, boxes) in enumerate(rigs):
        x = pad + (i % cols) * (cw + pad)
        y = pad + (i // cols) * rowh
        d.text((x, y), name, fill=(255, 236, 190, 255))
        for j, k in enumerate('ABCDET'):
            sheet.alpha_composite(boxes[k].resize((58, 56), Image.LANCZOS), (x + j * 62, y + 16))
        sheet.alpha_composite(r, (x + (cw - r.width) // 2, y + 90 + ch - r.height))
    sheet.save(OUT)
    print(sheet.size)


if __name__ == '__main__':
    main()

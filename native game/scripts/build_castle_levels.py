"""Cuts the five castle levels (wood, ironwood, steel, brick, marble) out of the full castle
pictures in scripts/castle_level_art: 24 blocks and the ship under them, each.

Every block is a piece of its level's picture, so all 24 together are that picture again.
Rows from the ground up: 5, 5, 5, 5, 3 and 1 blocks (row 4 has columns 1-3, row 5 column 2).

  python3 scripts/build_castle_levels.py

Writes assets/castle/levels/*.webp, src/components/castleArt.ts (their require list),
src/game/castleGeometry.json (where each block stands, picture px) and
src/game/castleLevelSprites.ts (the same art as data URIs for the battle engine).
"""
import base64, glob, io, json, os
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

import castle_clean_cuts as clean

SRC = 'scripts/castle_level_art/'
OUT = 'assets/castle/levels/'
MATS = ['wood', 'ironwood', 'steel', 'brick', 'marble']
CLEAN = {'wood', 'ironwood', 'steel', 'brick', 'marble'}  # levels cut along clean outlines (castle_clean_cuts.py); the others wait for their turn
W, H = 884, 1152          # the pictures
AXIS = 883                # x mirrors to AXIS - x
BOTTOM = 1274             # foot of the ship's keel (made here: the pictures end in the waves)
WATER = 1062              # waterline
DECK = 930                # deck line the floors are measured from
HULL_X, HULL_W = 29, 824  # ship, left end and width
APP_K, ENG_K = 0.75, 0.75  # art size, of the picture's
LANCZOS = Image.LANCZOS

mir = lambda pts: [(AXIS - x, y) for x, y in pts]

# --- outlines (picture px) ---
DOME = [(60, 688), (60, 592), (141, 592), (141, 574), (149, 555), (164, 537), (184, 523), (199, 516), (201, 503), (205, 494),
        (210, 503), (212, 516), (228, 523), (245, 537), (258, 555), (264, 572), (268, 592), (268, 688)]
CONE = [(60, 604), (60, 490), (154, 460), (157, 440), (198, 375), (201, 318), (219, 318), (219, 374), (248, 440), (248, 517), (268, 575), (268, 604)]
CONE_R = [(823, 604), (823, 490), (729, 460), (729, 318), (664, 318), (664, 374), (635, 440), (635, 517), (615, 575), (615, 604)]
HOUSE = [(371, 548), (371, 455), (365, 443), (398, 385), (486, 385), (518, 443), (512, 455), (512, 548)]
STAR = [(366, 0), (366, 230), (334, 262), (352, 292), (378, 299), (505, 299), (531, 292), (549, 262), (517, 230), (517, 0)]
rect = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
X = [60, 231, 371, 512, 652, 823]

# (row, col): outline, and the outlines in front of it that are cut out of it
PIECES = {}
for c in range(5):
    PIECES[0, c] = (rect(X[c], 842, X[c + 1], 915 if c in (0, 4) else 950), [])
    PIECES[1, c] = (rect(X[c], 684, X[c + 1], 842), [])
# (the bit of wall over the dome's shoulder goes with the dome: the wall beside it then ends straight)
DOME_WALL = DOME[:14] + [(268, 545), (268, 694), (60, 694)]
PIECES[2, 0] = (DOME_WALL, [])
# (rows 2 end lower than they show: the clean walls in front have gaps between their battlements)
PIECES[2, 1] = ([(250, 541), (374, 541), (374, 694), (266, 694), (266, 574), (250, 574)], [])
PIECES[2, 2] = (rect(374, 540, 510, 694), [])
PIECES[2, 3] = ([(633, 541), (510, 541), (510, 694), (617, 694), (617, 574), (633, 574)], [])
PIECES[2, 4] = (mir(DOME_WALL), [])
PIECES[3, 0] = (CONE, [DOME])
PIECES[3, 1] = (rect(243, 453, 379, 545), [DOME])
PIECES[3, 2] = (HOUSE, [])
PIECES[3, 3] = (rect(508, 453, 638, 545), [mir(DOME)])
PIECES[3, 4] = (CONE_R, [mir(DOME)])
PIECES[4, 1] = (rect(225, 170, 373, 453), [CONE, STAR, HOUSE])
PIECES[4, 2] = ([(375, 297), (507, 297), (507, 343), (518, 343), (518, 453), (365, 453), (365, 343), (375, 343)], [])
PIECES[4, 3] = (rect(510, 170, 658, 453), [CONE_R, STAR, HOUSE])
PIECES[5, 2] = (STAR, [])
# Back to front: upper floors first, so the one below covers their foot.
ORDER = clean.ORDER
assert len(ORDER) == 24

# The wall each block stands for (hits, holes, buttons): x0, top, x1, foot
CELLS = {}
for c in range(5):
    x0, x1 = (88, 231, 371, 512, 652)[c], (231, 371, 512, 652, 795)[c]
    CELLS[0, c] = (x0, 842, x1, 930)
    CELLS[1, c] = (x0, 684, x1, 842)
CELLS.update({
    (2, 0): (88, 517, 266, 684), (2, 1): (266, 545, 374, 684), (2, 2): (374, 545, 510, 684), (2, 3): (510, 545, 617, 684), (2, 4): (617, 517, 795, 684),
    (3, 0): (158, 330, 248, 517), (3, 1): (248, 453, 371, 545), (3, 2): (371, 385, 512, 545), (3, 3): (512, 453, 635, 545), (3, 4): (635, 330, 725, 517),
    (4, 1): (233, 185, 373, 453), (4, 2): (373, 299, 510, 385), (4, 3): (510, 185, 650, 453), (5, 2): (366, 48, 517, 299),
})

# Top of the ship: the walls stand behind it.
# (the balustrade's end posts are not the same distance from the middle)
RAIL_MARBLE = [(0, 866), (58, 868), (70, 876), (88.5, 874), (88.5, 883), (141, 888), (207, 890), (213, 889), (213.5, 885), (218.5, 879.5), (224, 885), (224, 889),
               (229, 890.5), (229, 897), (226.5, 899), (226.5, 916.5), (274, 916.5), (307, 943),
               (576, 943), (598, 917.5), (645.5, 917.5), (645.5, 899), (643.5, 897), (643.5, 891.5), (649.5, 890), (650, 886), (655, 880), (660, 886), (660, 890),
               (665, 891.5), (742, 888), (794, 883), (794, 874), (813, 876), (825, 868), (883, 866)]
RAIL = [(0, 898), (90, 900), (222, 909), (262, 917), (305, 943), (578, 943), (621, 917), (661, 909), (793, 900), (884, 898)]


def load(m):
    """The castle picture without its background, and without the generator's mark."""
    im = Image.open(f'{SRC}{m}_full.webp').convert('RGB')
    k = Image.open(f'{SRC}{m}_mask.webp').convert('L').resize(im.size).filter(ImageFilter.MinFilter(3))
    im = im.convert('RGBA')
    im.putalpha(k)
    flip = Image.new('RGBA', im.size)
    flip.paste(ImageOps.mirror(im), (0, 0))
    b = (734, 1000, 804, 1084)  # the mark sat here: the left anchor, mirrored
    soft = Image.new('L', (70, 84), 0)
    ImageDraw.Draw(soft).rectangle((7, 7, 62, 76), fill=255)
    al = im.getchannel('A')
    im.paste(flip.crop(b), b[:2], soft.filter(ImageFilter.GaussianBlur(3)))
    b = (500, 225, 550, 300)  # the right arch
    al.paste(ImageChops.lighter(al.crop(b), flip.getchannel('A').crop(b)), b[:2])
    im.putalpha(al)
    if m != 'marble':
        b = (738, 590, 800, 684)
        im.paste(flip.crop(b), b[:2])
    return im


def shape(poly, minus=(), grow=0):
    k = Image.new('L', (W * 2, H * 2), 0)
    d = ImageDraw.Draw(k)
    d.polygon([(x * 2, y * 2) for x, y in poly], fill=255)
    for p in minus:
        d.polygon([(x * 2, y * 2) for x, y in p], fill=0)
    k = k.resize((W, H), Image.BOX)
    return k.filter(ImageFilter.MaxFilter(2 * grow + 1)) if grow else k


def cut(im, mask):
    o = im.copy()
    o.putalpha(ImageChops.multiply(im.getchannel('A'), mask))
    return o


# Neighbours overlap by 2 px (the same picture on both sides), so no gap shows between them.
MASKS = {k: shape(p, minus, 2) for k, (p, minus) in PIECES.items()}
for r, hang in ((0, clean.LANTERN), (1, clean.ORNAMENT)):  # what hangs between two walls is the middle block's
    for p in (hang, clean.swap(hang)):
        MASKS[r, 2] = ImageChops.lighter(MASKS[r, 2], shape(p))
BOX = {}


def hull(m, im):
    top = RAIL_MARBLE if m == 'marble' else RAIL
    ship = cut(im, shape(top + [(W, H), (0, H)]))
    if m == 'marble':  # the lit windows behind the balusters belong to the wall, not to the ship
        px = ship.load()
        for x0 in (145, AXIS - 178):
            for y in range(894, 908):
                for x in range(x0, x0 + 34):
                    r, g, b, a = px[x, y]
                    if r - b > 85:
                        px[x, y] = (r, g, b, 0)
    # below the waves the picture ends: planks, darker the deeper they go
    seam = 1052
    fade = Image.new('L', (W, H), 255)
    d = ImageDraw.Draw(fade)
    for y in range(seam, H):
        d.line((122, y, 761, y), fill=max(0, 255 - (y - seam) * 14))
    ship.putalpha(ImageChops.multiply(ship.getchannel('A'), fade))
    keel = Image.new('RGBA', (W, BOTTOM), (20, 12, 10, 255))
    strip = im.convert('RGB').crop((250, 976, 294, 990)).resize((W, 22), LANCZOS)
    y, i = 1034, 0
    while y < BOTTOM:
        s = strip.transpose(Image.FLIP_TOP_BOTTOM) if i % 2 == 0 else strip
        keel.paste(s.point(lambda v, f=max(.3, .8 - .06 * i): int(v * f)), (0, y))
        ImageDraw.Draw(keel).line((0, y + 21, W, y + 21), fill=(24, 14, 10, 255), width=2)
        y += 22
        i += 1
    edge = [(112, 1036), (128, 1070), (160, 1110), (208, 1148), (276, 1180), (360, 1200), (441, 1206)]
    k = Image.new('L', (W * 2, BOTTOM * 2), 0)
    ImageDraw.Draw(k).polygon([(x * 2, y * 2) for x, y in edge + mir(edge)[::-1]], fill=255)
    keel.putalpha(k.resize((W, BOTTOM), LANCZOS))
    out = Image.new('RGBA', (W, BOTTOM))
    out.alpha_composite(keel)
    out.alpha_composite(ship, (0, 0))
    return out


# --- Small towers: a column that is not finished yet ends in one, so a castle looks like a castle from
# its first blocks. They are the picture's own towers, smaller; `top` is its battlement, for the
# walls that end flat. The last block of a column has its own roof.
COL_X = [159, 300, 441, 582, 724]
SMALL_STAR = [(366, 0), (366, 232), (378, 240), (378, 299), (505, 299), (505, 240), (517, 232), (517, 0)]


def tower_art(im, parts=None):
    """name: (picture, x of the tower's middle in it)"""
    def take(mask, box, axis, k):
        q = (mask if parts else cut(im, mask)).crop(box)
        return scaled(q, k), (axis - box[0]) * k
    star = cut(im, shape(SMALL_STAR))
    long = star.copy()
    long.alpha_composite(cut(im, shape(rect(379, 290, 504, 386))))
    if parts:  # a level with clean cuts: its whole towers
        t = clean.clean_towers(im, parts)
        star, long = t['star'], t['long']
    pick = lambda name, key: t[name] if parts else shape(*PIECES[key])
    k = .78
    out = {
        'cap0': take(pick('c0', (3, 0)), (150, 310, 250, 512), 204, .95),
        'cap1': take(pick('t1', (4, 1)), (236, 176, 373, 450), 308, .72),
        'cap2': (scaled(long.crop((360, 40, 524, 384)), k), 81 * k),
        'cap3': take(pick('t3', (4, 3)), (508, 176, 645, 450), 577, .72),
        'cap4': take(pick('c4', (3, 4)), (632, 310, 732, 512), 679, .95),
        'star': (scaled(star.crop((360, 40, 524, 299)), .72), 81 * .72),
    }
    for c in range(5):
        x0, _, x1, _ = CELLS[1, c]
        top = (parts[1, c] if parts else im).crop((x0, 668, x1, 722))  # 16 px of room for spikes
        if not parts:
            top.paste((0, 0, 0, 0), (0, 0, top.width, 16))
        out[f'top{c}'] = (top, 0)
    out.update(plan_art(im, parts, out['top2'][0]))
    return out


def plan_art(im, parts, top):
    """Pieces of the seven castle plans (src/features/castle/castlePlan.ts), cut from the same blocks:
    the domes without their trees, the star tower without arches and flag, and a flat tower."""
    dome0 = clean._with(parts[2, 0], clean.mask(clean.DOME))
    dome4 = clean._with(parts[2, 4], clean.mask(mir(clean.DOME)))
    star = clean.clean_towers(im, parts)['star']
    spire = clean._with(star, clean.mask(clean.STAR, clean.STAR_TOP))
    # the flag's end is still on the star's right side: its left side again, mirrored round x = 443
    left = spire.crop((410, 36, 443, 94))
    spire.paste((0, 0, 0, 0), (443, 36, 520, 94))
    spire.paste(left.transpose(Image.FLIP_LEFT_RIGHT), (443, 36))
    # the flat tower: the star tower under its roof, with a battlement on it
    x0, x1, eave = 366, 516, 186
    flat = Image.new('RGBA', (x1 - x0, 300 - eave + 44))
    body = clean._with(star, clean.mask(rect(x0, eave, x1, 301))).crop((x0, eave, x1, 300))
    flat.alpha_composite(body, (0, 44))
    flat.alpha_composite(top.resize((x1 - x0, 57), LANCZOS))
    flat.paste((44, 22, 15, 255), (0, 55, x1 - x0, 58))  # the battlement's lower edge
    return {'dome0': (dome0.crop((136, 480, 274, 698)), 0), 'dome4': (dome4.crop((610, 480, 748, 698)), 0),
            'spire': (spire.crop((364, 36, 520, 302)), 0), 'flat': (flat, 0)}


def crowns(arts):
    """Where the towers stand for every place a column can end: {(row, col): (cap, trim or None)}, boxes in picture px."""
    out = {}
    for r, c in PIECES:
        if (r + 1, c) not in PIECES or (r == 2 and c in (0, 4)):
            continue  # (the domes are roofs already)
        name = 'star' if (r, c) == (4, 2) else f'cap{c}'
        im, axis = arts[name]
        foot = {0: 842, 1: 712, 2: 545, 3: 410 if c == 2 else 453, 4: 303}[r] + 4
        cap = (name, round(COL_X[c] - axis), foot - im.height, im.width, im.height)
        flat = r in (0, 2) or (r == 3 and c != 2)
        x0, y0, x1, _ = CELLS[r, c]
        out[r, c] = (cap, (f'top{c}', x0, y0 - 46, x1 - x0, 54) if flat else None)
    return out


def webp(im, q=86):
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=q, method=6, alpha_quality=92)
    return b.getvalue()


def scaled(im, k):
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), LANCZOS)


def assemble(parts, ship, have=None, arts=None):
    """The castle of the blocks in `have`, with the small towers (arts) on its unfinished columns."""
    o = Image.new('RGBA', (W, BOTTOM))
    crown = crowns(arts) if arts else {}
    put = lambda a: o.alpha_composite(arts[a[0]][0].resize(a[3:], LANCZOS), a[1:3])
    for k in ORDER:
        if have is not None and k not in have:
            continue
        ends = have is not None and (k[0] + 1, k[1]) not in have and k in crown
        if ends:
            put(crown[k][0])
        o.alpha_composite(parts[k], BOX[k][:2])
        if ends and crown[k][1]:
            put(crown[k][1])
    o.alpha_composite(ship)
    return o


def build():
    pics = {m: load(m) for m in MATS}
    whole = {m: clean.clean_parts(pics[m], m, Image.open(f'{SRC}{m}_full.webp')) for m in CLEAN}
    piece = lambda m, k: whole[m][k] if m in whole else cut(pics[m], MASKS[k])
    # one box per block for all five levels, so levels can be mixed in one castle
    for k in ORDER:
        bb = None
        for m in MATS:
            b = piece(m, k).getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
            bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
        # whole multiples of 4 px: exact sizes at 3/4 scale
        x0, y0 = bb[0] // 4 * 4, bb[1] // 4 * 4
        BOX[k] = (x0, y0, x0 + -(-(bb[2] - x0) // 4) * 4, y0 + -(-(bb[3] - y0) // 4) * 4)
    parts = {m: {k: piece(m, k).crop(BOX[k]) for k in ORDER} for m in MATS}
    ships = {m: hull(m, im) for m, im in pics.items()}
    return pics, parts, ships, whole


if __name__ == '__main__':
    pics, parts, ships, whole = build()
    os.makedirs(OUT, exist_ok=True)
    for f in glob.glob(OUT + '*.webp'):
        os.remove(f)
    hy = 864
    hull_box = (HULL_X, hy, HULL_X + HULL_W, BOTTOM - 2)
    # engine sheet: the blocks packed in shelves
    SHEET_W, x, y, shelf, at = 1000, 0, 0, 0, {}
    for k in sorted(ORDER, key=lambda k: -(BOX[k][3] - BOX[k][1])):
        w, h = [round((BOX[k][i + 2] - BOX[k][i]) * ENG_K) for i in (0, 1)]
        if x + w > SHEET_W:
            x, y, shelf = 0, y + shelf + 2, 0
        at[k] = (x, y)
        x += w + 2
        shelf = max(shelf, h)
    towers = {m: tower_art(pics[m], whole.get(m)) for m in MATS}
    crown = crowns(towers['wood'])
    tat = {}
    for n in sorted(towers['wood'], key=lambda n: -towers['wood'][n][0].height):
        w, h = [round(v * ENG_K) for v in towers['wood'][n][0].size]
        if x + w > SHEET_W:
            x, y, shelf = 0, y + shelf + 2, 0
        tat[n] = (x, y, w, h)
        x += w + 2
        shelf = max(shelf, h)
    sheet_h = y + shelf
    ts, total = [], 0
    for m in MATS:
        sheet = Image.new('RGBA', (SHEET_W, sheet_h))
        for k in ORDER:
            p = scaled(parts[m][k], ENG_K)
            sheet.paste(p, at[k])
            open(f'{OUT}{m}_{k[0]}{k[1]}.webp', 'wb').write(webp(scaled(parts[m][k], APP_K)))
        for n, (im, _) in towers[m].items():
            sheet.paste(im.resize(tat[n][2:], LANCZOS), tat[n][:2])
            open(f'{OUT}{m}_{n}.webp', 'wb').write(webp(scaled(im, APP_K)))
        ship = scaled(ships[m].crop(hull_box), APP_K)
        open(f'{OUT}{m}_hull.webp', 'wb').write(webp(ship))
        a, b = webp(sheet, 82), webp(ship, 82)
        total += len(a) + len(b)
        uri = lambda v: 'data:image/webp;base64,' + base64.b64encode(v).decode()
        ts.append(f'  {m}: {{\n    walls: "{uri(a)}",\n    hull: "{uri(b)}",\n  }},')
    icon = assemble(parts['marble'], ships['marble']).crop((0, 0, W, 1090))  # the menu's level button
    icon = icon.crop(icon.getbbox())
    open(OUT + 'icon.webp', 'wb').write(webp(icon.resize((360, round(360 * icon.height / icon.width)), LANCZOS)))

    geo = {
        'k': ENG_K, 'deck': DECK, 'bottom': BOTTOM, 'water': WATER,
        # the ship under a base of 3 or 4 blocks: the same picture, this much smaller round (x, y) on the deck
        'small': {'k': .745, 'x': 441, 'y': 943},
        'hull': {'x': hull_box[0], 'y': hull_box[1], 'w': hull_box[2] - hull_box[0], 'h': hull_box[3] - hull_box[1]},
        'rail': RAIL, 'railMarble': RAIL_MARBLE,
        # in drawing order. x, y, w, h: the picture; sx, sy: in the engine's sheet; wall: x0, top, x1, foot
        'blocks': [{'row': r, 'col': c, 'x': BOX[r, c][0], 'y': BOX[r, c][1], 'w': BOX[r, c][2] - BOX[r, c][0], 'h': BOX[r, c][3] - BOX[r, c][1],
                    'sx': at[r, c][0], 'sy': at[r, c][1], 'wall': CELLS[r, c]} for r, c in ORDER],
        # small towers on a column that ends at (row, col); art = their places in the engine's sheet
        'crowns': [{'row': r, 'col': c, **{n: dict(zip(('art', 'x', 'y', 'w', 'h'), v)) for n, v in zip(('cap', 'trim'), crown[r, c]) if v}} for r, c in sorted(crown)],
        # every picture's place in the engine's sheet: the blocks by 'row col', then the towers and battlements
        'art': {**{f'{r}{c}': [*at[r, c], *[round((BOX[r, c][i + 2] - BOX[r, c][i]) * ENG_K) for i in (0, 1)]] for r, c in ORDER}, **{n: list(v) for n, v in tat.items()}},
    }
    with open('src/game/castleGeometry.json', 'w') as f:
        f.write(json.dumps(geo).replace('{"row"', '\n  {"row"') + '\n')
    with open('src/game/castleLevelSprites.ts', 'w') as f:
        f.write('/** Made by scripts/build_castle_levels.py: the 24 blocks (one sheet) and the ship of each castle level. */\n'
                'export const CASTLE_LEVEL_URIS: Record<string, { walls: string; hull: string }> = {\n' + '\n'.join(ts) + '\n};\n')
    with open('src/components/castleArt.ts', 'w') as f:
        f.write("/** Made by scripts/build_castle_levels.py: the castle's block pictures by level, then 'row col'. */\n"
                "import { ImageSourcePropType } from 'react-native';\n\n"
                'export const CASTLE_BLOCK_ART: Record<string, Record<string, ImageSourcePropType>> = {\n')
        for m in MATS:
            f.write(f'  {m}: {{\n')
            for r, c in sorted(ORDER):
                f.write(f"    '{r}{c}': require('../../assets/castle/levels/{m}_{r}{c}.webp'),\n")
            f.write('  },\n')
        f.write('};\n\n/** The small towers and battlements on unfinished columns (castleGeometry.json, crowns). */\n'
                'export const CASTLE_TOWER_ART: Record<string, Record<string, ImageSourcePropType>> = {\n')
        for m in MATS:
            f.write(f'  {m}: {{\n')
            for n in sorted(towers[m]):
                f.write(f"    {n}: require('../../assets/castle/levels/{m}_{n}.webp'),\n")
            f.write('  },\n')
        f.write('};\n\nexport const CASTLE_HULL_ART: Record<string, ImageSourcePropType> = {\n')
        for m in MATS:
            f.write(f"  {m}: require('../../assets/castle/levels/{m}_hull.webp'),\n")
        f.write('};\n')
    print('engine art', total // 1024, 'KB, sheet', SHEET_W, sheet_h)

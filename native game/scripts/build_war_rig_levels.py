"""Build the Mad Max war rig (modern tank) parts.

Everything is drawn from scratch in the game's cartoon style (thick dark outline, flat
colours, light top edges); no source art is needed. The game assembles the rig itself:
the tank hull, plus one box per upgrade on a 5 x 5 deck grid (filled left to right, then
upward). Each box has its own material: wood -> steel -> green (modern armour). The top
box of every column carries roof gear (command hatch + periscope, or antenna + dish).

Run:      python3 -I scripts/build_war_rig_levels.py
Preview:  python3 -I scripts/build_war_rig_levels.py --preview <materials> <out.png>
          materials = one letter per box in slot order, e.g. wwsgg (w/s/g)
Out:      assets/cars/rig_*.png, src/features/castle/warRigParts.ts (app) and
          src/game/extraRigSprites.ts (battle engine)
"""
import base64
import io
import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..')
INK = (26, 16, 10, 255)
B = 330                  # module (floor) size on the hull's scale (hull is 2460 px wide)
DECK_Y = 160             # modules stand on the hull's flat roof (top edge y=150)
COLS, ROWS = 5, 5        # deck grid
COL0 = 150               # left edge of deck column 0 (columns are B apart)
POD_X = (355, 857)       # side gun pods on the armour skirt
MOUNT_Y = 300            # side gun pods bolted onto the armour skirt
OUT_W = 840              # exported hull width (px); every part uses the same scale
SCALE = OUT_W / 2460
BOX_MATS = {'wood': 'wood', 'steel': 'steel', 'green': 'modern'}
KINDS = ('slit', 'era', 'cmd')
SS2 = 2                  # supersampling for the deck parts
HULL_COLS = (2, 3, 4, 5)  # hull lengths: a rig with n boxes uses min(5, max(2, n)) columns

# Module materials, per level: (main, light, dark, slit/window glow, detail style)
MATERIALS = {
    'wood':   dict(main=(170, 112, 62, 255), light=(206, 150, 92, 255), dark=(112, 70, 36, 255), glow=(255, 190, 90, 255)),
    'iron':   dict(main=(118, 116, 116, 255), light=(158, 156, 154, 255), dark=(78, 74, 72, 255), glow=(255, 150, 60, 255)),
    'steel':  dict(main=(92, 102, 114, 255), light=(138, 150, 164, 255), dark=(60, 66, 76, 255), glow=(120, 210, 255, 255)),
    'modern': dict(main=(100, 108, 96, 255), light=(140, 150, 130, 255), dark=(66, 72, 64, 255), glow=(110, 220, 255, 255)),
}
RUST = (150, 82, 40, 255)
HAZARD = (236, 180, 40, 255)
GLOW = MATERIALS['modern']['glow']
MOD, MOD_L, MOD_D = MATERIALS['modern']['main'], MATERIALS['modern']['light'], MATERIALS['modern']['dark']

def scaled(img, width):
    return img.resize((round(width), round(img.height * width / img.width)), Image.LANCZOS)


def _canvas(w, h):
    img = Image.new('RGBA', (w * SS2, h * SS2), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = lambda pts: [(x * SS2, y * SS2) for x, y in pts]
    bx = lambda x0, y0, x1, y1: [x0 * SS2, y0 * SS2, x1 * SS2, y1 * SS2]
    return img, d, k, bx


def _done(img):
    return img.resize((img.width // SS2, img.height // SS2), Image.LANCZOS)


def wheel_list(cols):
    """Road wheels, 268 apart from the rear, as many as fit before the front idler."""
    last = 1968 - (COLS - cols) * B
    out, x = [], 360
    while x <= last + 1:
        out.append((x, 542 - 24 - 78, 78))
        x += 268
    return out


def modern_hull(layer='full', cols=COLS):
    """layer: 'full' (everything, for menus), 'gear' (track belt, horns, wheel arms: drawn
    first in battle), 'wheels' (sprocket, idler, road wheels: cut into spinning sprites),
    'body' (hull + skirt: drawn over the moving track in battle).

    New low-profile modern tank hull, drawn from scratch in the game's cartoon style
    (thick dark outline, flat colours, light top edges): wedge glacis, armoured side
    skirt with reactive-armour blocks, rubber track with road wheels."""
    from PIL import ImageDraw
    SS = 2
    # Shorter deck for fewer box columns: everything ahead of the deck slides back by
    # one module (B) per missing column, so the tank grows as boxes are added.
    dx = -(COLS - cols) * B
    W, H = 2460 + dx, 560
    img = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = lambda pts: [(x * SS, y * SS) for x, y in pts]
    box = lambda x0, y0, x1, y1: [x0 * SS, y0 * SS, x1 * SS, y1 * SS]
    ow = 11 * SS
    BODY, BODY_L, BODY_D = (88, 96, 84, 255), (128, 138, 118, 255), (62, 68, 60, 255)
    TRACK, TRACK_L = (36, 36, 38, 255), (66, 66, 70, 255)

    # ---- Running gear: realistic rubber-padded track, road wheels, sprocket, idler ----
    X0, X1, Y0, Y1 = 70, 2310 + dx, 330, 542   # track envelope
    R = (Y1 - Y0) / 2
    LCX, RCX, CY = X0 + R, X1 - R, (Y0 + Y1) / 2
    G = layer in ('full', 'gear')
    WH = layer in ('full', 'wheels')
    BD = layer in ('full', 'body')
    # Outer belt
    if G: d.rounded_rectangle(box(X0, Y0, X1, Y1), radius=R * SS, fill=(28, 28, 30, 255), outline=INK, width=ow)
    # Inner cavity (shadow between the top and bottom runs)
    if G: d.rounded_rectangle(box(X0 + 30, Y0 + 30, X1 - 30, Y1 - 34), radius=(R - 30) * SS, fill=(20, 20, 22, 255))

    def link_pts():
        """Points every ~42 px around the track centre line of the outer band."""
        rr = R - 15
        pts = []
        x = LCX
        while x < RCX:                       # bottom run
            pts.append((x, CY + rr, 0)); x += 42
        for i in range(1, 10):               # front curve
            a = math.pi / 2 - i * math.pi / 10
            pts.append((RCX + rr * math.cos(a), CY + rr * math.sin(a), a))
        x = RCX
        while x > LCX:                       # top run
            pts.append((x, CY - rr, 0)); x -= 42
        for i in range(1, 10):               # rear curve
            a = -math.pi / 2 - i * math.pi / 10
            pts.append((LCX + rr * math.cos(a), CY + rr * math.sin(a), a))
        return pts
    # Track shoes: lighter rubber pad with a dark gap on each side
    for x, y, a in (link_pts() if layer == 'full' else []):
        if a == 0:
            d.rounded_rectangle(box(x - 17, y - 11, x + 17, y + 11), radius=4 * SS, fill=(62, 62, 66, 255), outline=(14, 14, 16, 255), width=3 * SS)
            d.line(k([(x - 11, y - 5), (x + 11, y - 5)]), fill=(92, 92, 96, 255), width=3 * SS)
        else:
            ca, sa = math.cos(a), math.sin(a)
            tx, ty = -sa, ca
            pts = [(x + tx * 17 + ca * 11, y + ty * 17 + sa * 11), (x - tx * 17 + ca * 11, y - ty * 17 + sa * 11),
                   (x - tx * 17 - ca * 11, y - ty * 17 - sa * 11), (x + tx * 17 - ca * 11, y + ty * 17 - sa * 11)]
            d.polygon(k(pts), fill=(62, 62, 66, 255), outline=(14, 14, 16, 255))
    # Guide horns on the inside of the bottom run, between the wheels
    for x in (range(int(LCX) + 20, int(RCX) - 10, 42) if G else []):
        d.polygon(k([(x - 8, Y1 - 34), (x - 4, Y1 - 50), (x + 4, Y1 - 50), (x + 8, Y1 - 34)]), fill=(70, 70, 74, 255), outline=INK)

    def road_wheel(cx, cy, r):
        # torsion arm going back to the hull
        if G: d.line(k([(cx, cy), (cx - 96, cy - 40)]), fill=(40, 42, 40, 255), width=22 * SS)
        if not WH: return
        d.ellipse(box(cx - r, cy - r, cx + r, cy + r), fill=(32, 32, 34, 255), outline=INK, width=ow)       # rubber tyre
        r2 = r - 16
        d.ellipse(box(cx - r2, cy - r2, cx + r2, cy + r2), fill=(98, 104, 96, 255), outline=INK, width=6 * SS)  # steel rim
        d.arc(box(cx - r2 + 6, cy - r2 + 6, cx + r2 - 6, cy + r2 - 6), 190, 280, fill=(150, 158, 146, 255), width=6 * SS)
        r3 = r2 * 0.62
        d.ellipse(box(cx - r3, cy - r3, cx + r3, cy + r3), fill=(80, 86, 80, 255), outline=INK, width=5 * SS)   # dish
        for i in range(8):                                                                                       # bolts
            a = i * math.pi / 4
            bx_, by_ = cx + r3 * 0.72 * math.cos(a), cy + r3 * 0.72 * math.sin(a)
            d.ellipse(box(bx_ - 4.5, by_ - 4.5, bx_ + 4.5, by_ + 4.5), fill=(30, 30, 32, 255))
        r4 = r3 * 0.42
        d.ellipse(box(cx - r4, cy - r4, cx + r4, cy + r4), fill=(124, 130, 120, 255), outline=INK, width=5 * SS)  # hub cap
        d.ellipse(box(cx - 5, cy - 5, cx + 5, cy + 5), fill=INK)

    def sprocket(cx, cy, r):
        if not WH: return
        pts = []
        for i in range(26):
            a = i * math.pi / 13
            rr = r + (16 if i % 2 == 0 else 0)
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
        d.polygon(k(pts), fill=(70, 74, 70, 255), outline=INK)
        d.line(k(pts + [pts[0]]), fill=INK, width=6 * SS, joint='curve')
        d.ellipse(box(cx - r + 8, cy - r + 8, cx + r - 8, cy + r - 8), fill=(96, 102, 94, 255), outline=INK, width=6 * SS)
        for i in range(6):                                                    # lightening holes
            a = i * math.pi / 3 + 0.3
            hx, hy = cx + r * 0.52 * math.cos(a), cy + r * 0.52 * math.sin(a)
            d.ellipse(box(hx - 11, hy - 11, hx + 11, hy + 11), fill=(24, 24, 26, 255), outline=INK, width=3 * SS)
        d.ellipse(box(cx - 18, cy - 18, cx + 18, cy + 18), fill=(124, 130, 120, 255), outline=INK, width=5 * SS)

    def idler(cx, cy, r):
        if not WH: return
        d.ellipse(box(cx - r, cy - r, cx + r, cy + r), fill=(80, 86, 80, 255), outline=INK, width=ow)
        d.arc(box(cx - r + 10, cy - r + 10, cx + r - 10, cy + r - 10), 190, 280, fill=(140, 148, 136, 255), width=6 * SS)
        for i in range(5):
            a = i * 2 * math.pi / 5
            hx, hy = cx + r * 0.5 * math.cos(a), cy + r * 0.5 * math.sin(a)
            d.ellipse(box(hx - 12, hy - 12, hx + 12, hy + 12), fill=(24, 24, 26, 255), outline=INK, width=3 * SS)
        d.ellipse(box(cx - 16, cy - 16, cx + 16, cy + 16), fill=(124, 130, 120, 255), outline=INK, width=5 * SS)

    sprocket(LCX + 4, CY - 4, 70)
    idler(RCX - 4, CY - 4, 68)
    for wx, wy, wr in wheel_list(cols):
        road_wheel(wx, wy, wr)

    if not BD:
        return img.resize((W, H), Image.LANCZOS)
    # Upper hull: flat roof, short rear bevel, long wedge glacis at the front
    G1, G2, G3 = 1900 + dx, 1960 + dx, 2400 + dx
    hull = [(70, 150), (G1, 150), (G3, 262), (G3, 290), (50, 290), (40, 190)]
    d.polygon(k(hull), fill=BODY)
    d.polygon(k([(70, 150), (G1, 150), (G2, 164), (78, 164)]), fill=BODY_L)          # lit roof edge
    d.polygon(k([(G1, 150), (G3, 262), (G3, 290), (G2, 290), (G1, 164)]), fill=(104, 112, 98, 255))  # glacis
    d.line(k([(G2, 164), (G3, 262)]), fill=BODY_L, width=10 * SS)
    d.line(k(hull + [hull[0]]), fill=INK, width=ow, joint='curve')
    # Rear engine grille, panel seams, bolts
    d.rounded_rectangle(box(110, 190, 420, 250), radius=10 * SS, fill=BODY_D, outline=INK, width=7 * SS)
    for x in range(132, 410, 30):
        d.line(k([(x, 198), (x + 14, 242)]), fill=INK, width=6 * SS)
    for x in [x for x in (760, 1380) if x < G1 - 80]:
        d.line(k([(x, 166), (x, 262)]), fill=BODY_D, width=7 * SS)
    for x in range(520, 1880 + dx, 120):
        d.ellipse(box(x - 7, 236 - 7, x + 7, 236 + 7), fill=INK)
    # Headlight + hazard stripes on the glacis
    d.rounded_rectangle(box(2210 + dx, 210, 2290 + dx, 250), radius=10 * SS, fill=(250, 226, 150, 255), outline=INK, width=7 * SS)
    for i in range(5):
        x = 2030 + dx + i * 64
        d.polygon(k([(x, 262), (x + 30, 262), (x + 56, 290), (x + 26, 290)]), fill=(236, 180, 40, 255))
    # Exhaust pipe at the back
    d.rounded_rectangle(box(14, 200, 60, 236), radius=8 * SS, fill=BODY_D, outline=INK, width=7 * SS)

    # Side skirt with reactive armour blocks (covers the top of the track)
    skirt = [(80, 272), (2230 + dx, 272), (2330 + dx, 330), (2300 + dx, 378), (100, 378), (66, 330)]
    d.polygon(k(skirt), fill=BODY_D)
    d.line(k(skirt + [skirt[0]]), fill=INK, width=ow, joint='curve')
    x = 120
    while x + 120 < 2250 + dx:
        d.rounded_rectangle(box(x, 286, x + 128, 364), radius=8 * SS, fill=BODY, outline=INK, width=7 * SS)
        d.line(k([(x + 12, 296), (x + 116, 296)]), fill=BODY_L, width=6 * SS)
        for bx in (x + 22, x + 106):
            d.ellipse(box(bx - 6, 344 - 6, bx + 6, 344 + 6), fill=INK)
        x += 142
    return img.resize((W, H), Image.LANCZOS)


def armour_module(kind, mat, top_floor, elite=False):
    """One deck module (floor), B wide, bottom at the image bottom.
    kind: 'cmd' command post (vision slit + door), 'era' four armour plates,
    'slit' plain wall with two firing slits. Only the top floor gets the chamfered roof
    and roof gear (hatch + periscope on 'cmd', antenna + dish on 'era')."""
    m = MATERIALS[mat]
    main, light, dark, glow = m['main'], m['light'], m['dark'], m['glow']
    w = B + 10
    head = 190 if top_floor else 0
    h = B + head
    img, d, k, bx = _canvas(w, h)
    ow = 11 * SS2
    top = h - B
    cham = 40 if top_floor else 0
    body = [(5, top + cham), (5 + cham, top), (w - 5 - cham, top), (w - 5, top + cham), (w - 5, h - 6), (5, h - 6)]
    d.polygon(k(body), fill=main)
    if top_floor:
        d.polygon(k([(45, top), (w - 45, top), (w - 5, top + 40), (5, top + 40)]), fill=light)
    else:
        d.rectangle(bx(5, top, w - 5, top + 14), fill=light)

    # Material surface
    if mat == 'wood':
        for y in range(top + cham + 34, h - 44, 34):                     # planks
            d.line(k([(10, y), (w - 10, y)]), fill=dark, width=5 * SS2)
        for i, y in enumerate(range(top + cham + 10, h - 50, 34)):       # plank end joints
            x = 70 + (i * 97) % 200
            d.line(k([(x, y), (x, y + 24)]), fill=dark, width=4 * SS2)
        for x in (5, w - 37):                                            # iron corner bands
            d.rectangle(bx(x, top + cham, x + 32, h - 44), fill=(84, 80, 78, 255), outline=INK, width=6 * SS2)
            for y in range(top + cham + 24, h - 50, 60):
                d.ellipse(bx(x + 10, y, x + 22, y + 12), fill=INK)
    elif mat == 'iron':
        d.line(k([(w / 2, top + cham + 6), (w / 2, h - 44)]), fill=dark, width=6 * SS2)
        d.line(k([(10, top + B / 2 + 10), (w - 10, top + B / 2 + 10)]), fill=dark, width=6 * SS2)
        for x, y in ((26, top + cham + 26), (w - 30, top + cham + 26), (26, top + B / 2 + 30), (w - 30, top + B / 2 + 30)):
            d.ellipse(bx(x - 6, y - 6, x + 6, y + 6), fill=INK)
        for x0, y0, rw, rh in ((40, h - 120, 70, 50), (w - 120, top + cham + 60, 50, 70)):
            d.polygon(k([(x0, y0), (x0 + rw, y0 + 10), (x0 + rw - 14, y0 + rh), (x0 + 6, y0 + rh - 8)]), fill=RUST)
    elif mat == 'steel':
        d.line(k([(w / 2, top + cham + 6), (w / 2, h - 44)]), fill=dark, width=5 * SS2)
        d.line(k([(14, top + cham + 18), (w - 14, top + cham + 18)]), fill=light, width=5 * SS2)

    d.line(k(body + [body[0]]), fill=INK, width=ow, joint='curve')
    if top_floor:
        d.line(k([(5, top + 40), (w - 5, top + 40)]), fill=INK, width=7 * SS2)
    # Bottom skid plate / floor beam
    d.rectangle(bx(5, h - 44, w - 5, h - 6), fill=dark, outline=INK, width=7 * SS2)
    for x in range(30, w - 20, 50):
        d.ellipse(bx(x - 6, h - 31, x + 6, h - 19), fill=INK)
    if elite:
        for i in range(6):
            x = 18 + i * 56
            d.polygon(k([(x, h - 40), (x + 26, h - 40), (x + 48, h - 10), (x + 22, h - 10)]), fill=HAZARD)
        d.line(k([(5, h - 44), (w - 5, h - 44)]), fill=INK, width=7 * SS2)
        d.line(k([(5, h - 6), (w - 5, h - 6)]), fill=INK, width=7 * SS2)

    yb = top + cham
    if kind == 'cmd':
        d.rounded_rectangle(bx(48, yb + 42, w - 48, yb + 88), radius=10 * SS2, fill=(30, 34, 38, 255), outline=INK, width=8 * SS2)
        d.rounded_rectangle(bx(62, yb + 54, w - 62, yb + 76), radius=6 * SS2, fill=glow)
        d.rounded_rectangle(bx(110, yb + 120, w - 110, h - 52), radius=10 * SS2, fill=dark, outline=INK, width=8 * SS2)
        d.line(k([(130, yb + 150), (w - 130, yb + 150)]), fill=light, width=6 * SS2)
        d.ellipse(bx(w - 138, yb + 190, w - 122, yb + 206), fill=HAZARD)
    elif kind == 'era':
        for r in range(2):
            for c in range(2):
                x0, y0 = 28 + c * 146, yb + 24 + r * 106
                d.rounded_rectangle(bx(x0, y0, x0 + 130, y0 + 90), radius=8 * SS2, fill=light, outline=INK, width=7 * SS2)
                d.line(k([(x0 + 12, y0 + 14), (x0 + 118, y0 + 14)]), fill=tuple(min(255, c2 + 30) for c2 in light[:3]) + (255,), width=5 * SS2)
                for bxx in (x0 + 20, x0 + 110):
                    d.ellipse(bx(bxx - 6, y0 + 64, bxx + 6, y0 + 76), fill=INK)
    else:  # 'slit'
        for x0 in (60, w - 140):
            d.rounded_rectangle(bx(x0, yb + 70, x0 + 80, yb + 150), radius=10 * SS2, fill=dark, outline=INK, width=8 * SS2)
            d.rounded_rectangle(bx(x0 + 30, yb + 84, x0 + 50, yb + 136), radius=5 * SS2, fill=(30, 34, 38, 255))
            d.rounded_rectangle(bx(x0 + 34, yb + 92, x0 + 46, yb + 128), radius=3 * SS2, fill=glow)

    if top_floor:
        top_ = top
        if kind == 'cmd':
            d.rounded_rectangle(bx(70, top_ - 34, 190, top_ + 4), radius=14 * SS2, fill=light, outline=INK, width=8 * SS2)
            d.rectangle(bx(230, top_ - 90, 260, top_ + 2), fill=dark, outline=INK, width=7 * SS2)
            d.rectangle(bx(222, top_ - 110, 290, top_ - 84), fill=main, outline=INK, width=7 * SS2)
            d.rectangle(bx(270, top_ - 104, 286, top_ - 90), fill=glow)
        else:
            d.line(k([(60, top_), (60, top_ - 175)]), fill=INK, width=7 * SS2)
            d.ellipse(bx(52, top_ - 186, 68, top_ - 170), fill=(230, 70, 50, 255), outline=INK, width=4 * SS2)
            d.rectangle(bx(44, top_ - 16, 78, top_ + 2), fill=dark, outline=INK, width=6 * SS2)
            d.rectangle(bx(210, top_ - 40, 226, top_ + 2), fill=dark, outline=INK, width=6 * SS2)
            d.chord(bx(160, top_ - 120, 290, top_ - 30), 150, 330, fill=light, outline=INK, width=8 * SS2)
            d.ellipse(bx(212, top_ - 84, 230, top_ - 66), fill=INK)
    return _done(img)


def gun_pod():
    """Modern side gun: armoured box mount with a long barrel and muzzle brake,
    angled a little upward, facing forward (right)."""
    w, h = 300, 170
    img, d, k, bx = _canvas(w, h)
    ow = 9 * SS2
    # Barrel drawn on its own layer, then rotated about the pivot
    bar, bd, bk, bbx = _canvas(w, h)
    py = 92
    bd.rounded_rectangle(bbx(120, py - 13, 262, py + 13), radius=8 * SS2, fill=(70, 74, 72, 255), outline=INK, width=ow)
    bd.line(bk([(130, py - 5), (252, py - 5)]), fill=(130, 136, 130, 255), width=5 * SS2)
    bd.rounded_rectangle(bbx(246, py - 22, 292, py + 22), radius=6 * SS2, fill=MOD_D, outline=INK, width=ow)
    bd.line(bk([(262, py - 22), (262, py + 22)]), fill=INK, width=5 * SS2)
    bd.line(bk([(276, py - 22), (276, py + 22)]), fill=INK, width=5 * SS2)
    bar = bar.rotate(10, resample=Image.BICUBIC, center=(130 * SS2, py * SS2))
    img.alpha_composite(bar)
    # Mount: wedge-shaped armoured box on a base plate
    mount = [(18, 160), (18, 92), (50, 60), (150, 60), (176, 100), (176, 160)]
    d.polygon(k(mount), fill=MOD)
    d.polygon(k([(50, 60), (150, 60), (164, 80), (34, 80)]), fill=MOD_L)
    d.line(k(mount + [mount[0]]), fill=INK, width=ow, joint='curve')
    d.rounded_rectangle(bx(48, 104, 128, 124), radius=6 * SS2, fill=(30, 34, 38, 255), outline=INK, width=6 * SS2)
    d.rounded_rectangle(bx(58, 110, 118, 118), radius=3 * SS2, fill=GLOW)
    d.rectangle(bx(4, 146, 192, 166), fill=MOD_D, outline=INK, width=7 * SS2)
    for x in (30, 98, 166):
        d.ellipse(bx(x - 5, 151, x + 5, 161), fill=INK)
    return _done(img)


def slot_kind(col, row):
    """Face style of the box in a slot (fixed per slot so the rig looks the same everywhere)."""
    return KINDS[(col + row * 2) % 3]


def top_kind(col):
    """Top box of a column: command post on even columns, antenna box on odd ones."""
    return 'cmd' if col % 2 == 0 else 'era'


# Running gear geometry (hull px), kept in step with modern_hull().
TRK_X0, TRK_Y0, TRK_Y1 = 70, 330, 542
TRK_R = (TRK_Y1 - TRK_Y0) / 2
TRK_LCX, TRK_CY = TRK_X0 + TRK_R, (TRK_Y0 + TRK_Y1) / 2


def gear_geom(cols):
    dx = -(COLS - cols) * B
    rcx = 2310 + dx - TRK_R
    return dict(rcx=rcx, wheels=wheel_list(cols), sprocket=(TRK_LCX + 4, TRK_CY - 4, 70 + 16), idler=(rcx - 4, TRK_CY - 4, 68))


def wheel_sprites():
    """Spinning wheel sprites, each cut square around its centre (so it rotates in place)."""
    layer = modern_hull('wheels')
    out = {}
    g = gear_geom(COLS)
    for key, (cx, cy, r) in (('wheel', g['wheels'][0]), ('sprocket', g['sprocket']), ('idler', g['idler'])):
        h = r + 14
        out[key] = layer.crop((round(cx - h), round(cy - h), round(cx + h), round(cy + h)))
    return out


def rig_hull(layer='full', cols=COLS):
    """Tank hull + the two side gun pods, with a deck for `cols` box columns."""
    hull = modern_hull(layer, cols)
    if layer == 'gear':
        return hull
    pod = gun_pod()
    pod = scaled(pod, pod.width * 1.3)
    for x in POD_X:
        hull.alpha_composite(pod, (round(x - 125), round(MOUNT_Y + 70 - pod.height)))
    return hull


def make_parts():
    """All rig parts at native scale: {'hull': img, 'box_<mat>_<kind>': img, 'top_<mat>_<kind>': img}."""
    parts = {}
    for c in HULL_COLS:
        parts[f'hull_{c}'] = rig_hull('full', c)
        parts[f'gear_{c}'] = rig_hull('gear', c)
        parts[f'body_{c}'] = rig_hull('body', c)
    parts.update(wheel_sprites())
    for mat, pal in BOX_MATS.items():
        for kind in KINDS:
            parts[f'box_{mat}_{kind}'] = armour_module(kind, pal, False)
        for kind in ('cmd', 'era'):
            parts[f'top_{mat}_{kind}'] = armour_module(kind, pal, True)
    return parts


def compose(parts, mats):
    """Assemble a rig like the game does; mats = list of 'wood'/'steel'/'green' in slot order."""
    n = len(mats)
    hull = parts[f'hull_{min(COLS, max(2, n))}']
    rows = (n + COLS - 1) // COLS
    head = rows * B + 200
    canvas = Image.new('RGBA', (hull.width, hull.height + head), (0, 0, 0, 0))
    canvas.alpha_composite(hull, (0, head))
    heights = [sum(1 for i in range(n) if i % COLS == c) for c in range(COLS)]
    for i, mat in enumerate(mats):
        col, row = i % COLS, i // COLS
        top = row == heights[col] - 1
        key = f'top_{mat}_{top_kind(col)}' if top else f'box_{mat}_{slot_kind(col, row)}'
        im = parts[key]
        canvas.alpha_composite(im, (COL0 + col * B - 5, head + DECK_Y - row * B - im.height))
    return canvas.crop(canvas.getchannel('A').getbbox())


def preview(code, path):
    """Write one assembled rig on a dark background for review, without touching game assets."""
    names = {'w': 'wood', 's': 'steel', 'g': 'green'}
    img = compose(make_parts(), [names[c] for c in code])
    img.thumbnail((1200, 900))
    bg = Image.new('RGBA', (img.width + 80, img.height + 80), (24, 26, 34, 255))
    bg.alpha_composite(img, (40, 40))
    bg.save(path)


def main():
    import sys
    if len(sys.argv) == 4 and sys.argv[1] == '--preview':
        preview(sys.argv[2], sys.argv[3])
        return
    parts = make_parts()
    out_dir = os.path.join(ROOT, 'assets', 'cars')
    for f in os.listdir(out_dir):
        if f.startswith('rig_') or f.startswith('war_rig_l'):
            os.remove(os.path.join(out_dir, f))
    uris, sizes = {}, {}
    for key, im in parts.items():
        im = im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS)
        im.save(os.path.join(out_dir, f'rig_{key}.png'), optimize=True)
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=92, method=6)
        uris[key] = base64.b64encode(buf.getvalue()).decode()
        sizes[key] = im.size
    total = sum(len(u) for u in uris.values()) * 3 // 4 // 1024
    print(len(parts), 'parts,', total, 'KB of webp; hulls', [sizes[f'hull_{c}'] for c in HULL_COLS])

    geom = {
        'hullW': sizes['hull_5'][0], 'hullH': sizes['hull_5'][1],
        'deckY': round(DECK_Y * SCALE, 3), 'col0X': round((COL0 - 5) * SCALE, 3), 'colStep': round(B * SCALE, 3),
        'rowStep': round(B * SCALE, 3), 'cols': COLS, 'rows': ROWS,
        'boxW': sizes['box_wood_slit'][0], 'boxH': sizes['box_wood_slit'][1],
        'topH': sizes['top_wood_cmd'][1],
    }
    sc = lambda v: round(v * SCALE, 3)
    # One hull per deck length. Battle: track shoes run round each loop and the wheel
    # sprites spin at these centres.
    geom['hulls'] = {}
    for c in HULL_COLS:
        g = gear_geom(c)
        geom['hulls'][str(c)] = {
            'hullW': sizes[f'hull_{c}'][0],
            'gear': {
                'lcx': sc(TRK_LCX), 'rcx': sc(g['rcx']), 'cy': sc(TRK_CY), 'rr': sc(TRK_R - 15),
                'link': sc(42), 'shoeW': sc(34), 'shoeH': sc(22),
                'wheels': [[sc(x), sc(y)] for x, y, _ in g['wheels']], 'wheelR': sc(78),
                'sprocket': [sc(g['sprocket'][0]), sc(g['sprocket'][1])], 'idler': [sc(g['idler'][0]), sc(g['idler'][1])],
            },
        }
    kinds = [[slot_kind(c, r) for c in range(COLS)] for r in range(ROWS)]
    tops = [top_kind(c) for c in range(COLS)]
    import json
    with open(os.path.join(ROOT, 'src', 'game', 'extraRigSprites.ts'), 'w') as f:
        f.write('// Mad Max war rig parts (scripts/build_war_rig_levels.py). The engine assembles the rig\n')
        f.write('// from the hull and one box per deck slot.\n')
        f.write(f'export const RIG_GEOM = {json.dumps(geom)};\n')
        f.write(f'export const RIG_SLOT_KINDS: string[][] = {json.dumps(kinds)};\n')
        f.write(f'export const RIG_TOP_KINDS: string[] = {json.dumps(tops)};\n')
        f.write('export const EXTRA_RIG_URIS: Record<string, string> = {\n')
        for key in parts:
            if key.startswith('hull_'):
                continue  # battle draws the hull from its gear + body layers
            f.write(f'  {key}: "data:image/webp;base64,{uris[key]}",\n')
        f.write('};\n')
    with open(os.path.join(ROOT, 'src', 'features', 'castle', 'warRigParts.ts'), 'w') as f:
        f.write('// Generated by scripts/build_war_rig_levels.py: war rig part images + deck geometry.\n')
        f.write('/* eslint-disable */\n')
        f.write("import type { ImageSourcePropType } from 'react-native';\n\n")
        f.write(f'export const RIG_GEOM = {json.dumps(geom)};\n')
        f.write(f'export const RIG_SLOT_KINDS: string[][] = {json.dumps(kinds)};\n')
        f.write(f'export const RIG_TOP_KINDS: string[] = {json.dumps(tops)};\n\n')
        f.write('export const RIG_PART_SPRITES: Record<string, ImageSourcePropType> = {\n')
        for key in parts:
            f.write(f"  {key}: require('../../../assets/cars/rig_{key}.png'),\n")
        f.write('};\n')


if __name__ == '__main__':
    main()

"""Clean cuts: every block of a castle picture along its own outline (straight walls, whole towers).

What another block hides in the picture (the wall behind a dome, the foot behind the ship's rail) is
filled in from the block's own wall, so each block also looks whole by itself. Put together the
blocks are the picture again. All coordinates are picture px. Used by build_castle_levels.py.
"""
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

W, H = 884, 1152
AXIS = 883
SS = 4
RAIL = [(0, 898), (90, 900), (222, 909), (262, 917), (305, 943), (578, 943), (621, 917), (661, 909), (793, 900), (884, 898)]
rect = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
mir = lambda pts: [(AXIS - x, y) for x, y in pts]

# back to front
ORDER = [(5, 2), (3, 0), (4, 2), (4, 1), (4, 3), (3, 4), (3, 1), (3, 3), (3, 2),
         (2, 1), (2, 3), (2, 2), (2, 0), (2, 4), (1, 1), (1, 3), (1, 0), (1, 4), (1, 2), (0, 1), (0, 3), (0, 0), (0, 4), (0, 2)]

STAR = [(428, 100), (366, 177), (373, 187), (375, 203), (379, 205), (379, 283), (375, 286), (376, 300), (506, 300), (507, 285),
        (502, 283), (502, 205), (507, 202), (508, 186), (516, 177), (455, 100)]
STAR_TOP = rect(410, 36, 456, 103)
RIBBON = [(454, 54), (465, 53), (478, 56), (484, 60), (482, 68), (492, 68), (503, 65), (514, 67), (521, 72), (512, 78), (519, 89), (507, 85), (496, 88), (485, 91), (472, 89), (471, 79), (455, 79), (450, 81)]
ARCH_L = [(382, 224), (374, 226), (362, 232), (349, 241), (335, 250), (331, 262), (336, 264), (354, 291), (357, 280), (366, 267), (382, 262)]
ARCH_R = [(500, 224), (508, 226), (520, 232), (533, 241), (546, 250), (551, 262), (546, 266), (527, 291), (525, 280), (516, 267), (500, 262)]
T1 = [(294, 243), (235, 321), (243, 328), (244, 343), (248, 346), (248, 426), (245, 428), (245, 436), (248, 438), (248, 456),
      (366, 456), (366, 438), (369, 436), (369, 428), (366, 426), (366, 346), (369, 343), (370, 327), (378, 320), (320, 243)]
T1_TOP = [(307, 174), (301, 186), (303, 189), (303, 218), (300, 228), (296, 247), (318, 247), (315, 230), (314, 222), (311, 220), (325, 220), (342, 224), (365, 222), (352, 208), (364, 191), (345, 194), (332, 189), (318, 191), (311, 189), (314, 187)]
TURRET1 = [(250, 365), (230, 387), (237, 394), (239, 409), (250, 415)]
T3 = [(562, 243), (503, 320), (511, 328), (512, 342), (516, 346), (516, 426), (513, 428), (514, 437), (516, 439), (516, 456),
      (633, 456), (633, 439), (637, 436), (637, 429), (633, 427), (633, 346), (638, 343), (639, 327), (647, 320), (588, 243)]
T3_TOP = [(575, 174), (569, 186), (571, 190), (571, 219), (568, 228), (564, 247), (586, 247), (583, 230), (582, 222), (578, 220), (594, 221), (610, 224), (634, 222), (620, 207), (632, 190), (612, 193), (600, 189), (588, 191), (579, 190), (582, 187)]
TURRET3 = [(632, 363), (652, 387), (644, 396), (643, 410), (632, 416)]
MID = [(377, 298), (505, 298), (505, 312), (502, 314), (502, 342), (520, 343), (520, 456), (363, 456), (363, 343), (379, 342), (379, 314), (377, 312)]
CONE_L = [(209.5, 325), (204, 339), (206, 341), (206, 364), (202, 371), (199, 383), (156, 445), (164, 451), (164, 463), (167, 465), (167, 547),
          (244, 547), (244, 465), (251, 463), (251, 451), (259, 445), (219, 383), (217, 371), (213, 364), (213, 341), (215, 339)]
CONE_R = [(661, 389), (627, 446), (634, 451), (634, 462), (637, 464), (637, 547), (710, 547), (710, 465), (714, 463), (714, 451), (721, 446), (687, 389)]
CONE_R_TOP = [(673, 314), (667, 326), (669, 330), (669, 365), (666, 372), (663, 393), (685, 393), (680, 373), (678, 362), (688, 362), (703, 366), (728, 365), (715, 350), (728, 334), (707, 337), (694, 332), (677, 333), (677, 330), (680, 326)]
HOUSE = [(398, 387), (485, 387), (488, 393), (515, 443), (509, 447), (509, 540.5), (378, 540.5), (378, 447), (366, 443), (394, 393)]
BAY = rect(508, 453, 639, 542)
POT_L = [(376, 646), (368, 648), (362, 655), (361, 661), (365, 667), (368, 681), (376, 684)]
POT_R = [(508, 641), (515, 642), (521, 649), (522, 661), (520, 667), (517, 681), (508, 684)]
DOME = [(204.5, 482), (201.5, 503), (197, 506), (198, 511), (193, 519), (180, 523), (165, 533), (152, 548), (144, 562), (141, 574), (141, 679), (138, 681), (138, 697),
        (271, 697), (271, 679), (264, 678), (264, 585), (268, 583), (268, 574), (264, 573), (262, 563), (255, 548), (244, 533), (230, 524), (216, 519), (211, 511), (212, 506), (207.5, 503)]
PLANTS = [(84, 697), (84, 596), (118, 596), (122, 545), (142, 528), (150, 518), (170, 516), (182, 513), (190, 516), (193, 520), (150, 560), (144, 600), (144, 697)]
POSTS = [(88, 230), (230, 370.5), (370.5, 511.5), (511.5, 652), (652, 794)]
MERLONS = [[(89, 106), (120, 137), (151, 167), (181, 197), (212, 230)],
           [(230, 247), (260, 276), (291, 307), (322, 338), (353, 370.5)],
           [(370.5, 387), (401, 418), (431, 448), (461, 479), (493, 511.5)],
           [(511.5, 528), (542, 558), (572, 588), (603, 620), (635, 652)],
           [(652, 669), (681, 697), (711, 729), (743, 760), (775, 793)]]
TREES = [(84, 697), (84, 596), (118, 596), (144, 600), (144, 697)]
# levels whose battlement is iron posts with spikes: the middle of each post
SPIKES = {'ironwood': [[98, 128, 158.5, 189, 220], [239.5, 268.5, 299, 330, 360], [379.5, 410, 440.5, 471, 501],
                       [521, 550, 580.5, 611.5, 641], [660.5, 690, 721, 751, 784]]}
SPIKES['steel'] = SPIKES['brick'] = SPIKES['ironwood']
NO_SHRUBS = {'ironwood', 'steel', 'brick', 'marble'}  # levels without flowers on the domes' shoulders
ORNAMENT = [(367, 731), (374, 731), (375, 742), (381, 751), (379, 762), (379, 779), (371, 789), (369, 789), (362, 779), (362, 762), (359, 751), (366, 742)]
LANTERN = [(366, 840), (373, 840), (373, 856), (380, 866), (377, 886), (371, 897), (368, 897), (361, 886), (358, 866), (365, 856)]
# The stone level: wide posts with caps, round battlements, its own banner, lantern and flower pots,
# and a balustrade on the ship that stands higher than the other levels' rail.
CAPS_M = [(86.5, 109), (210, 250), (351, 389.5), (492, 530), (631, 671), (773, 796)]
MERLONS_M = [[(119.5, 139.5), (150, 170), (180.5, 201)], [(259.5, 279), (290, 309.5), (320.5, 340)], [(401, 419.5), (431.5, 450), (462, 481)],
             [(541, 559.5), (571, 590), (602.5, 621)], [(680.5, 699.5), (711.5, 731), (743, 761.5)]]
ORNAMENT_M = [(359, 740.5), (380.5, 740.5), (380.5, 750), (382, 754), (379.5, 762), (379.5, 784), (370.5, 794.5), (361, 784), (361, 762), (358.5, 754), (359, 750)]
LANTERN_M = [(368, 845), (371, 845), (375, 854), (373, 860), (380, 866), (380, 870), (377.5, 885), (379, 888), (371.5, 898), (369, 898.5),
             (360, 888), (361, 885), (358, 870), (358, 866), (366, 860), (363.5, 854)]
POT_LM = [(376, 646), (366, 648), (357, 653), (352, 660), (353, 667), (356, 673), (363, 680), (366, 682.5), (376, 682.5)]
POT_RM = [(508, 641), (517, 642), (526, 647), (531, 655), (530, 664), (527, 672), (520, 680), (517, 682.5), (508, 682.5)]
RAIL_M = [(0, 866), (74, 881), (141, 888), (206, 890), (207, 878), (230, 878), (231, 903), (642, 903), (643, 878), (666, 878), (667, 891), (742, 888), (809, 881), (884, 866)]
swap = lambda pts: [(881 - x, y) for x, y in pts]


def mask(*polys):
    k = Image.new('L', (W * SS, H * SS), 0)
    d = ImageDraw.Draw(k)
    for p in polys:
        d.polygon([(x * SS, y * SS) for x, y in p], fill=255)
    return np.asarray(k.resize((W, H), Image.BOX)).astype(np.float32) / 255


def edge(c):
    """x0, x1 of a wall column; neighbours share the dark line between them."""
    x0, x1 = POSTS[c]
    return x0 - (1 if c else 0), x1 + (1 if c < 4 else 0)


def wall_outline(c, y0, y1):
    """The wall's sides: straight, only the iron at the castle's two ends stands out by its 3 px."""
    x0, x1 = edge(c)
    out = [rect(x0 if c else 90, y0, x1 if c < 4 else 792, y1)]
    if c in (0, 4):
        for a, b in ((714, 732), (811, 842), (925, 943)):
            a, b = max(a, y0), min(b, y1)
            if b - a > 5:
                out.append(rect(87, a, 100, b) if c == 0 else rect(785, a, 795.5, b))
    return out


def stone_outline(c, r):
    """A wall of the stone level: posts that step out at their bands, caps and rounded battlements."""
    x0, x1 = edge(c)
    clip = lambda a, b: (max(a, x0) if c else a, min(b, x1) if c < 4 else b)
    y0, y1 = ((693, 842), (841, 943))[1 - r]
    out = [rect(x0 if c else 89, y0, x1 if c < 4 else 792.5, y1)]
    for a, b in ((714, 731), (809, 843), (922, 943)):
        a, b = max(a, y0), min(b, y1)
        if b - a > 5 and c in (0, 4):
            out.append(rect(86, a, 100, b) if c == 0 else rect(785, a, 795.5, b))
    if r:
        for a, b in (CAPS_M[c], CAPS_M[c + 1]):
            a, b = clip(a, b)
            out.append([(a, 684), (a + 1, 682.5), (b - 1, 682.5), (b, 684), (b, 690), (b - 1.5, 692), (b - 1.5, 716), (a + 1.5, 716), (a + 1.5, 692), (a, 690)])
        for a, b in MERLONS_M[c]:
            out.append([(a, 687.5), (a + 2, 685.5), (b - 2, 685.5), (b, 687.5), (b, 692), (b - 2, 694.5), (b - 2, 704), (a + 2, 704), (a + 2, 694.5), (a, 692)])
    return out


def spike(c, grow=0):
    return [(c, 669.5 - 2 * grow), (c + 7.5 + grow, 687), (c - 7.5 - grow, 687)]


def clean_parts(full, level='wood', raw=None):
    """{(row, col): RGBA the size of the picture} for the cut-out picture `full`."""
    F = np.asarray(full).astype(np.float32)
    src, seen = F[..., :3], F[..., 3] / 255  # seen: the picture without its sky
    parts = {}
    stone = level == 'marble'
    pot_l, pot_r = (POT_LM, POT_RM) if stone else (POT_L, POT_R)
    spikes = SPIKES.get(level)
    back = src.copy()  # the picture without the spikes that stand in front of floor 3
    if spikes:
        for y in range(666, 688):
            half = 3.5 + max(0, y - 669) * .5
            for c in sum(spikes, []):
                a, b = int(c - half), int(np.ceil(c + half))
                t = ((np.arange(a, b + 1) - a) / (b - a))[:, None]
                back[y, a:b + 1] = src[y, a - 1] * (1 - t) + src[y, b + 1] * t

    if stone:  # the same for its battlement
        tops = [(x, y, 682) for x, y in CAPS_M] + [(x, y, 685) for x, y in sum(MERLONS_M, [])]
        for x0, x1, top in tops:
            a, b = int(x0) - 3, int(x1) + 4
            for y in range(top - 1, 698):
                left, right = src[y, a - 1], src[y, b + 1]
                if a < 90 or b > 792:  # (beside the castle's ends is the sky)
                    left = right = right if a < 90 else left
                t = (np.arange(b - a + 1) / (b - a))[:, None]
                back[y, a:b + 1] = left * (1 - t) + right * t

    def put(key, a, rgb, line=None, top=0, soft=None):
        """`line`: the outline to ink, where a pixel of sky or of the block beside it is still on it."""
        if line is not None and level != 'wood':  # a brighter sky shines over these outlines: 1 px in
            slim = np.asarray(Image.fromarray((line * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) / 255.
            joins = seen >= .5  # not where another part of the castle joins on
            if key in ((3, 0), (3, 4)):  # (the domes stand in front of these: straight down to the foot)
                joins[495:, :200] = joins[495:, 684:] = False
            if stone and key != (5, 2):  # (nor where the cut-out picture has a loose rim there)
                far = Image.fromarray(((joins & (line == 0)) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(13))
                joins &= np.asarray(far) > 0
            slim = np.where(joins, line, slim)
            a = np.where((line > 0) & (a <= line + .01), np.maximum(slim, top), a)
            line = slim
        line = a if line is None else line
        inner = Image.fromarray((line * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))
        rim = np.clip(line - np.asarray(inner) / 255., 0, 1)
        lum = rgb @ np.array([.3, .59, .11], np.float32)
        t = rim * np.clip((lum - 60) / 40, 0, 1)
        t = (t if soft is None else t * soft)[..., None]
        rgb = rgb * (1 - t) + np.array([44, 22, 15], np.float32) * t
        parts[key] = Image.fromarray(np.dstack([rgb, np.clip(a, 0, 1) * 255]).round().astype(np.uint8), 'RGBA')

    def move(rgb, where, fx=lambda x, y: x, fy=lambda x, y: y, src=src):
        """Fills `where` (weights) with the block's own picture from (fx, fy)."""
        y, x = np.nonzero(where > 0)
        sx = np.clip(np.round(fx(x, y)), 0, W - 1).astype(int)
        sy = np.clip(np.round(fy(x, y)), 0, H - 1).astype(int)
        w = where[y, x][:, None]
        rgb[y, x] = rgb[y, x] * (1 - w) + src[sy, sx] * w

    def foot(rgb, a, y0=684):
        """The terrace under the battlement in front."""
        if stone:  # its own terrace
            a[y0:697] = a[y0 - 1]
            return
        plain = np.array([112, 74, 45], np.float32)
        green = (a[y0 - 1] > 0) & ((np.arange(W) < 138) | (np.arange(W) > 745))
        for y in range(y0, 697):
            rgb[y] = np.where(green[:, None], rgb[2 * y0 - 1 - y], plain * (.45 if y in (y0, 692) else .85 if y > 692 else 1))
        a[y0:697] = a[y0 - 1]

    Y, X = np.mgrid[0:H, 0:W]
    box = lambda *p: mask(rect(*p))

    wide = lambda k: np.asarray(Image.fromarray((np.clip(k, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))) / 255.

    # --- floor 6 and 5
    put((5, 2), np.maximum(mask(STAR, RIBBON), np.maximum(mask(STAR_TOP), np.maximum(mask(ARCH_L), mask(ARCH_R))) * seen), src.copy(), mask(STAR), mask(STAR_TOP) * seen)
    put((4, 1), mask(T1, TURRET1, T1_TOP), src.copy(), mask(T1, TURRET1), mask(T1_TOP))
    rgb = src.copy()
    move(rgb, mask([(639, 426), (625, 447), (625, 455), (639, 455)]), lambda x, y: 1150 - x)  # behind the small tower's roof
    put((4, 3), mask(T3, TURRET3, T3_TOP), rgb, mask(T3, TURRET3), mask(T3_TOP))
    rgb = src.copy()
    hid = mask([(398, 389), (485, 389), (490, 394), (519, 445), (519, 455), (364, 455), (364, 445), (391, 392)])
    band = lambda x, y: 352 + np.abs((y - 380) % 24 - 12)
    move(rgb, hid, fy=band)
    shaft = hid * box(410, 389, 471, 455)
    move(rgb, shaft, lambda x, y: 474 + np.abs((x - 410) % 44 - 22), lambda x, y: 315 + (y - 380) % 26)
    put((4, 2), mask(MID), rgb)

    # --- floor 4
    for left in (True, False):
        rgb = src.copy()
        m = 0 if left else 474
        if left:  # the eave behind the big tower, from the other side of the roof
            move(rgb, mask([(219, 383), (262, 440), (262, 466), (244, 466), (244, 424)]) * (X > 243), lambda x, y: 415 - x)
        dome = mask(DOME if left else mir(DOME))
        grow = wide((dome > 0) * 1.)
        plants = box(160, 503, 194, 548) if left else box(683, 500, 716, 548)
        bricks = np.maximum(grow, np.maximum(plants, box(160 + m, 511, 252 + m, 548)))
        low = bricks * (Y >= 503)
        x0, x1 = 168 + m, 242 + m if left else 709
        c = 204.5 if left else 677
        # bricks only: the window's columns take the wall beside it
        side = lambda x: np.where(np.abs(x - c) > 15, x, x0 + 3 + (x - c + 15) % (c - 20 - x0))
        move(rgb, low, lambda x, y: np.clip(side(x), x0, x1), lambda x, y: 468 + (y - 503) % 32)
        # the doorway, without the dome's spike in it
        door = Image.new('RGBA', (W * SS, H * SS))
        d = ImageDraw.Draw(door)
        q = lambda *p: [v * SS for v in p]
        light, dark, ink = (*src[486:498, int(c - 11):int(c - 8)].reshape(-1, 3).max(0).astype(int).tolist(), 255), (24, 14, 10, 255), (44, 20, 12, 255)
        d.rectangle(q(c - 7.5, 479, c + 7.5, 513), fill=dark)
        for s in (-1, 1):
            a, b = sorted((c + s * 7.7, c + s * 12.6))
            d.rectangle(q(a, 500, b, 513), fill=ink)
            d.rectangle(q(a + 1.2, 500, b - 1.2, 513), fill=light)
        d.rounded_rectangle(q(c - 17, 510, c + 17, 519), 2 * SS, fill=ink)
        d.rectangle(q(c - 15.5, 511.5, c + 15.5, 517), fill=light)
        door = np.asarray(door.resize((W, H), Image.LANCZOS)).astype(np.float32)
        da = door[..., 3:] / 255
        rgb = rgb * (1 - da) + door[..., :3] * da
        if left:
            put((3, 0), mask(CONE_L), rgb, mask(CONE_L))
        else:
            put((3, 4), mask(CONE_R, CONE_R_TOP), rgb, mask(CONE_R), mask(CONE_R_TOP))
    rgb = src.copy()
    move(rgb, box(240, 524, 254, 542), fy=lambda x, y: y - 28)
    put((3, 1), box(242, 453, 378, 541), rgb)
    rgb = src.copy()
    move(rgb, mask([(639, 500), (628, 506), (617, 520), (608, 543), (639, 543)]), lambda x, y: 1191 - x)
    put((3, 3), mask(BAY), rgb)
    put((3, 2), mask(HOUSE), src.copy())

    # --- floor 3
    for left in (True, False):
        rgb = back.copy()
        # end of the wall behind the dome: a post like the one at its other end
        if left:
            hide = wide(mask(pot_l) + box(371, 644, 377, 685))
            move(rgb, hide, (lambda x, y: np.where(x < 362, 700 - x, x)) if stone else (lambda x, y: x), lambda x, y: np.where(stone & (x < 362), y, y - 72))
            was = rgb.copy()
            move(rgb, box(246, 541, 271, 700), lambda x, y: np.where(x < 260, 622 - x, 542 - x),
                 lambda x, y: np.where((x >= 260) & (y < 602), 602 + (y - 541) % 40, y), was)
            move(rgb, box(246, 541, 271, 558), lambda x, y: x + 24)
            a = box(248, 541, 375, 684)
        else:
            hide = wide(mask(pot_r) + box(506, 640, 512, 685))
            move(rgb, hide, (lambda x, y: np.where(x > 521, 1064 - x, x)) if stone else (lambda x, y: x), lambda x, y: np.where(stone & (x > 521), y, y - 76))
            was = rgb.copy()
            move(rgb, box(612, 541, 637, 700), lambda x, y: np.where(x > 622, 1145 - x, 1224 - x), src=was)
            move(rgb, box(622, 541, 637, 558), lambda x, y: x - 110)
            a = box(509, 541, 635, 684)
        foot(rgb, a)
        put((2, 1 if left else 3), a, rgb)
    rgb, a = back.copy(), mask(rect(374, 540, 510, 684), pot_l, pot_r)
    foot(rgb, a)
    put((2, 2), a, rgb)
    for left in (True, False):
        f = (lambda p: p) if left else mir
        rgb, a = back.copy(), np.maximum(mask(f(DOME)), mask(f(TREES if level in NO_SHRUBS else PLANTS)) * seen)
        if not left:
            a[583:607, 740:751] = 0
        line = mask(f(DOME))
        foot(rgb, a)
        put((2, 0 if left else 4), a, rgb, line)

    rail = np.interp(np.arange(W), *zip(*RAIL))
    under = np.clip((Y - rail[None] + 1) / 7., 0, 1) * (Y < 960)

    if stone:
        _stone_walls(src, raw, box, move, put, Y)
        return parts

    # --- floors 2 and 1. What hangs on the line between two walls is the middle block's.
    for c in range(5):
        for r, y0, y1, hang, near in ((1, 684, 842, ORNAMENT, (731, 792)), (0, 841, 943, LANTERN, (836, 912))):
            rgb = src.copy()
            if r == 1 and raw is not None:
                rgb[:692] = np.asarray(raw.convert('RGB')).astype(np.float32)[:692]
            if c in (1, 3):
                x0, x1 = (352, 372) if c == 1 else (510.5, 530)
                for y in (near, (836, 844)):
                    move(rgb, box(x0, y[0], x1, y[1]), lambda x, y: x - 141 if c == 1 else x + 141)
            if r == 1:
                shape = [p for p in wall_outline(c, 693, y1)] + [rect(a, 690 if spikes else 685, b, 700) for a, b in MERLONS[c]]
                x0, x1 = edge(c)
                for m in spikes[c] if spikes else ():
                    shape += [spike(m), rect(max(x0, m - 9.5), 685.5, min(x1, m + 9.5), 692)]
            else:
                shape = wall_outline(c, y0, y1)
                if c != 2:  # the foot behind the ship's rail and stairs
                    move(rgb, under if c in (0, 4) else np.clip((Y - 903) / 9., 0, 1) * (Y < 960), lambda x, y: np.clip(x + 141 * (2 - c), 371, 511),
                         lambda x, y: np.where((np.abs(x + 141 * (2 - c) - 441) > 50) & (y < 909), 909, y))
            a = mask(*shape)
            if c == 2:
                k = np.maximum(mask(hang), mask(swap(hang)))
                a = np.maximum(a, k * (Y < y1 + 1))
            put((r, c), a, rgb)
    return parts


def _stone_walls(src, raw, box, move, put, Y):
    """Floors 2 and 1 of the stone level."""
    # the posts without lanterns: like the outer ones, whose plain panel goes on down
    bare = src.copy()
    for x0, x1, d, side in ((354.5, 386.5, -141, 382), (496, 527.5, 141, 497)):
        fy = lambda x, y: np.where(y < 866, y, 877 - np.abs((y - 866) % 22 - 11))
        light = src[900:910, side:side + 4].mean((0, 1)) / src[866:876, side + d:side + d + 4].mean((0, 1))
        where = box(x0, 842, x1, 912) * np.clip((912 - Y) / 4., 0, 1)
        t = np.clip((Y - 866) / 38., 0, 1)[..., None]  # (darker towards its foot)
        post = src.copy()
        move(post, where, lambda x, y: x + d, fy)
        k = where[..., None]
        bare = bare * (1 - k) + np.clip(post * (1 + (light - 1) * t), 0, 255) * k
    # and without the lanterns' light on the wall beside them
    wall = np.median(src[850:900, 396:408].reshape(-1, 3), 0)
    for x0, x1 in ((330, 404), (478, 552)):
        b = bare[842:914, x0:x1]
        b[..., 1:] = np.maximum(b[..., 1:], b[..., :1] * (wall[1:] / wall[0]) * .9)
    ramp = np.clip((Y - np.interp(np.arange(W), *zip(*RAIL_M))[None] + 7) / 4., 0, 1) * (Y < 960)
    for c in range(5):
        for r in (1, 0):
            rgb = src.copy()
            if r and raw is not None:
                rgb[:692] = np.asarray(raw.convert('RGB')).astype(np.float32)[:692]
            if c in (1, 3):
                x0, x1 = (354.5, 372) if c == 1 else (510.5, 527.5)
                if r:
                    move(rgb, box(x0, 737, x1, 798), lambda x, y: x - 141 if c == 1 else x + 141)
                else:
                    move(rgb, box(x0, 842, x1, 912), src=bare)
            if r == 0 and c != 2:  # what the balustrade and the stairs hide, in this wall's own light
                d = 141 * (2 - c)
                a, b = POSTS[c]
                own = src[848:876, int(a) + 24:int(b) - 24].mean((0, 1))
                gain = own / bare[848:876, int(a) + 24 + d:int(b) - 24 + d].mean((0, 1))
                glow = ((bare[..., 0] - bare[..., 2] > 85) & (box(418, 860, 464, 906) > 0))[..., None]  # (not the lit windows)
                lit = np.clip(bare * np.where(glow, 1, gain), 0, 255)
                move(rgb, ramp, lambda x, y: np.clip(x + d, 371, 511), src=lit)
            a = mask(*stone_outline(c, r))
            if c == 2:
                hang = ORNAMENT_M if r else LANTERN_M
                a = np.maximum(a, np.maximum(mask(hang), mask(swap(hang))))
            # the joint between two walls runs down the middle of a post: hardly a line
            x0, x1 = edge(c)
            soft = np.ones((H, W), np.float32)
            top = 694 if r else 0
            if c:
                soft[top:, :int(x0) + 3] = .2
            if c < 4:
                soft[top:, int(x1) - 2:] = .2
            if c == 2:
                soft[:, :368] = soft[:, 514:] = 1
            put((r, c), a, rgb, soft=soft)


def clean_towers(full, parts):
    """The picture's towers without what stands beside them, for the small towers of unfinished columns."""
    F = np.asarray(full).astype(np.float32)
    rgb, seen = F[..., :3].copy(), F[..., 3] / 255
    star = np.maximum(mask(STAR, RIBBON), mask(STAR_TOP) * seen)
    for y in range(342, 392):  # the shaft under it, without the banners
        for x0, x1 in ((379, 411), (470, 503)):
            rgb[y, x0:x1] = rgb[315 + (y - 342) % 27, x0:x1]
    img = lambda a: Image.fromarray(np.dstack([rgb, a * 255]).round().astype(np.uint8), 'RGBA')
    return {'star': img(star), 'long': img(np.maximum(star, mask(rect(379, 298, 502, 386)))),
            't1': _with(parts[4, 1], mask(T1, T1_TOP)), 't3': _with(parts[4, 3], mask(T3, T3_TOP)),
            'c0': parts[3, 0], 'c4': parts[3, 4]}


def _with(im, a):
    o = im.copy()
    o.putalpha(ImageChops.darker(im.getchannel('A'), Image.fromarray((a * 255).astype(np.uint8))))
    return o

"""Export the 6-level castle war rig art into the game.

usage: python3 export_castle.py <ref.webp> <project dir>

Writes
  assets/cars/rig_box_<mat>_<K>.png, rig_cap_<mat>_<kind>.png, rig_wing_<mat>_<l|r>.png,
  rig_hull_<n>_<mat>.png               (app, 2x hull px)
  src/features/castle/warRigParts.ts   (geometry + app sprite requires)
  src/game/extraRigSprites.ts          (battle engine: webp data URIs + geometry)
  src/game/rigCapSprites.ts            (battle engine: cap / wing geometry)
"""
import base64
import io
import json
import os
import sys

REF, PROJ = sys.argv[1], sys.argv[2]
sys.argv = [sys.argv[0], REF, PROJ, '/dev/null']
import castle_levels as C  # noqa: E402
from PIL import Image  # noqa: E402

R = C.R
LV = C.LEVELS
KINDS = ['A', 'B', 'C', 'D', 'E', 'T']
CAP_KINDS = ['belfry', 'horn_l', 'lamp', 'tower', 'exhaust', 'horn_r']
HULL_COLS = [2, 3, 4, 5]
CARS = os.path.join(PROJ, 'assets', 'cars')
X = C.EXPORT                     # app sprites are 2x hull px

# ---- geometry (hull px) -----------------------------------------------------------------
BOX_W, BOX_H = C.BOX_W, C.BOX_H  # 116 x 113
CAP_W = 140                      # uniform cap canvas (the belfry is 1.2 boxes wide)
CAP_PAD = (CAP_W - BOX_W) // 2


def belfry(caps):
    b = caps['lamp']
    b = b.crop((0, 0, b.width, 465))
    k = (b.width * 1.2) / b.width
    return b.resize((round(b.width * k), round(b.height * k)), Image.LANCZOS)


assets = {}
for lv in LV:
    src = C.recolour(lv)
    caps = C.make_caps(src)
    caps['belfry'] = belfry(caps)
    assets[lv] = dict(boxes=C.make_boxes(src, lv), caps=caps, wings=C.make_wings(src))
    print('art', lv, flush=True)

cap_up = max(round(assets[lv]['caps'][k].height / X) for lv in LV for k in CAP_KINDS)
CAP_GEOM = {'padX': CAP_PAD, 'up': cap_up, 'w': CAP_W, 'h': cap_up + 1}


def cap_canvas(im):
    """Cap art bottom-centred on a CAP_W x (up + 1) canvas (2x px); its foot overlaps the box by 1 px."""
    can = Image.new('RGBA', (CAP_GEOM['w'] * X, CAP_GEOM['h'] * X), (0, 0, 0, 0))
    can.alpha_composite(im, ((can.width - im.width) // 2, can.height - im.height))
    return can


w0 = assets['wood']['wings']
WING_GEOM = {s: {'w': round(w0[s]['img'].width / X), 'h': round(w0[s]['img'].height / X),
                 'tuck': round(w0[s]['tuck'] / X, 2), 'drop': round(w0[s]['drop'] / X, 2)} for s in 'lr'}

old_geom = R  # noqa
HULLS = {}
for n in HULL_COLS:
    full = Image.open(os.path.join(CARS, f'rig_hull_{n}.png')).convert('RGBA')
    body = R  # placeholder
    HULLS[n] = full

# ---- write PNGs for the app ----------------------------------------------------------------
for f in os.listdir(CARS):
    if f.startswith(('rig_box_', 'rig_top_', 'rig_cap_', 'rig_wing_')) or (f.startswith('rig_hull_') and f.count('_') == 3 and f != 'rig_hull_tile.png'):
        os.remove(os.path.join(CARS, f))
app_keys = {}


def save_app(im, name):
    im.save(os.path.join(CARS, name), 'WEBP', quality=88, method=6)


for lv in LV:
    A = assets[lv]
    for k in KINDS:
        name = f'rig_box_{lv}_{k}.webp'
        save_app(A['boxes'][k], name)
        app_keys[f'box_{lv}_{k}'] = name
    for k in CAP_KINDS:
        name = f'rig_cap_{lv}_{k}.webp'
        save_app(cap_canvas(A['caps'][k]), name)
        app_keys[f'cap_{lv}_{k}'] = name
    for s in 'lr':
        name = f'rig_wing_{lv}_{s}.webp'
        save_app(A['wings'][s]['img'], name)
        app_keys[f'wing_{lv}_{s}'] = name
    for n in HULL_COLS:
        name = f'rig_hull_{n}_{lv}.webp'
        save_app(C.recolour_hull(HULLS[n], lv), name)
        app_keys[f'hull_{n}_{lv}'] = name
    print('png', lv, flush=True)

# ---- battle engine: 1x webp data URIs -------------------------------------------------------
def uri(im, size):
    im = im.resize(size, Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=86, method=6)
    return base64.b64encode(buf.getvalue()).decode()


src_ts = open(os.path.join(PROJ, 'src', 'game', 'extraRigSprites.ts')).read()
old = {}
for line in src_ts.splitlines():
    line = line.strip()
    if line.startswith(('gear_', 'wheel', 'sprocket', 'idler', 'body_')) and 'base64,' in line:
        k = line.split(':')[0]
        old[k] = line.split('base64,')[1].rstrip('",')
geom_line = [l for l in src_ts.splitlines() if l.startswith('export const RIG_GEOM')][0]
geom = json.loads(geom_line.split('=', 1)[1].strip().rstrip(';'))
geom.update({'rows': 3, 'topH': geom['boxH']})

eng = {}
for k in ['wheel', 'sprocket', 'idler'] + [f'gear_{n}' for n in HULL_COLS]:
    eng[k] = old[k]
for n in HULL_COLS:
    body = Image.open(io.BytesIO(base64.b64decode(old[f'body_{n}']))).convert('RGBA')
    for lv in LV:
        eng[f'body_{n}_{lv}'] = uri(C.recolour_hull(body, lv), body.size)
caps_eng, wings_eng = {}, {}
for lv in LV:
    A = assets[lv]
    for k in KINDS:
        eng[f'box_{lv}_{k}'] = uri(A['boxes'][k], (BOX_W, BOX_H))
    for k in CAP_KINDS:
        caps_eng[f'cap_{lv}_{k}'] = uri(cap_canvas(A['caps'][k]), (CAP_GEOM['w'], CAP_GEOM['h']))
    for s in 'lr':
        wings_eng[f'wing_{lv}_{s}'] = uri(A['wings'][s]['img'], (WING_GEOM[s]['w'], WING_GEOM[s]['h']))

GEN = '// Generated by the castle art export (castle_levels.py): '
with open(os.path.join(PROJ, 'src', 'game', 'extraRigSprites.ts'), 'w') as f:
    f.write(GEN + 'war rig hull + castle blocks for the battle engine.\n/* eslint-disable */\n')
    f.write('export const RIG_GEOM = ' + json.dumps(geom) + ';\n')
    f.write('export const EXTRA_RIG_URIS: Record<string, string> = {\n')
    for k, v in eng.items():
        f.write(f'  {k}: "data:image/webp;base64,{v}",\n')
    f.write('};\n')
with open(os.path.join(PROJ, 'src', 'game', 'rigCapSprites.ts'), 'w') as f:
    f.write(GEN + 'castle towers and side wings for the battle engine.\n/* eslint-disable */\n')
    f.write('export const RIG_CAP_GEOM = ' + json.dumps(CAP_GEOM) + ';\n')
    f.write('export const RIG_WING_GEOM = ' + json.dumps(WING_GEOM) + ';\n')
    f.write('export const RIG_CAP_URIS: Record<string, string> = {\n')
    for k, v in {**caps_eng, **wings_eng}.items():
        f.write(f'  {k}: "data:image/webp;base64,{v}",\n')
    f.write('};\n')
with open(os.path.join(PROJ, 'src', 'features', 'castle', 'warRigParts.ts'), 'w') as f:
    f.write(GEN + 'war rig part images + deck geometry (app).\n/* eslint-disable */\n')
    f.write("import type { ImageSourcePropType } from 'react-native';\n")
    f.write("import { RIG_CAP_GEOM, RIG_WING_GEOM } from '../../game/rigCapSprites';\n\n")
    f.write('export { RIG_CAP_GEOM, RIG_WING_GEOM };\n')
    f.write('export const RIG_GEOM = ' + json.dumps(geom) + ';\n\n')
    f.write('export const RIG_PART_SPRITES: Record<string, ImageSourcePropType> = {\n')
    for k, name in app_keys.items():
        f.write(f"  {k}: require('../../../assets/cars/{name}'),\n")
    f.write('};\n')
print('cap geom', CAP_GEOM, 'wing geom', WING_GEOM)
print('engine KB', round(sum(len(v) for v in {**eng, **caps_eng, **wings_eng}.values()) / 1024))

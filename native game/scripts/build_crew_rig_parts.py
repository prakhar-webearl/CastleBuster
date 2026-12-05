#!/usr/bin/env python3
"""Slice the crew sprites into a simple cutout rig.

The app renders a hero as four pieces:
  body_top     : everything above the leg seam (head + torso + arms)
  body_bottom  : static bits below the seam (robe, staff, tail...), with the
                 leg rectangles removed so the animated legs show through
  leg_l/leg_r  : the two legs, cropped tightly around the visible leg

All coordinates are in *source sprite pixels*. The TypeScript config in
src/components/MainMenu.tsx (HERO_RIGS) must match these values.

Run from the native game folder:
    python3 scripts/build_crew_rig_parts.py
"""
from __future__ import annotations

import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "assets", "sprites")
OUT_DIR = os.path.join(SRC_DIR, "rig")

# name: sprite, width, height, hipY, bodyBottom, legTop, legL(clipL,clipR,pivotX), legR(...)
RIGS = {
    "iron_ball": dict(
        sprite="crew_iron_ball.webp", w=110, h=144,
        hipY=121, bodyBottom=126, legTop=115,
        legL=(8, 56, 26), legR=(58, 110, 90),
    ),
    "goblin_bomber": dict(
        sprite="crew_goblin_bomber.webp", w=121, h=144,
        hipY=121, bodyBottom=126, legTop=115,
        legL=(0, 48, 19), legR=(50, 121, 80),
    ),
    "archer": dict(
        sprite="crew_archer.webp", w=128, h=144,
        hipY=121, bodyBottom=126, legTop=115,
        legL=(20, 60, 43), legR=(61, 100, 81),
    ),
    "wizard": dict(
        sprite="crew_wizard.webp", w=126, h=144,
        hipY=121, bodyBottom=126, legTop=115,
        legL=(28, 58, 38), legR=(60, 85, 76),
    ),
    "frost_golem": dict(
        sprite="crew_frost_golem.webp", w=110, h=144,
        hipY=121, bodyBottom=126, legTop=115,
        legL=(8, 55, 24), legR=(56, 110, 91),
    ),
    "pyro_drake": dict(
        sprite="crew_pyro_drake.webp", w=110, h=144,
        hipY=121, bodyBottom=126, legTop=115,
        legL=(19, 45, 31), legR=(56, 110, 79),
    ),
}


def crop(im: Image.Image, box):
    return im.crop(box)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, cfg in RIGS.items():
        src = os.path.join(SRC_DIR, cfg["sprite"])
        im = Image.open(src).convert("RGBA")
        if im.size != (cfg["w"], cfg["h"]):
            raise SystemExit(f"{name}: expected {cfg['w']}x{cfg['h']}, got {im.size}")

        W, H = im.size
        body_bottom = cfg["bodyBottom"]
        leg_top = cfg["legTop"]
        lL, lR, lP = cfg["legL"]
        rL, rR, rP = cfg["legR"]

        body_top = crop(im, (0, 0, W, body_bottom))

        bottom = crop(im, (0, body_bottom, W, H)).copy()
        px = bottom.load()
        # Punch the leg windows out of the static bottom slice.
        for (clip_l, clip_r) in ((lL, lR), (rL, rR)):
            x0 = max(0, clip_l)
            x1 = min(W, clip_r)
            for y in range(bottom.height):
                for x in range(x0, x1):
                    px[x, y] = (0, 0, 0, 0)

        leg_l = crop(im, (lL, leg_top, lR, H))
        leg_r = crop(im, (rL, leg_top, rR, H))

        body_top.save(os.path.join(OUT_DIR, f"{name}_body_top.png"))
        bottom.save(os.path.join(OUT_DIR, f"{name}_body_bottom.png"))
        leg_l.save(os.path.join(OUT_DIR, f"{name}_leg_l.png"))
        leg_r.save(os.path.join(OUT_DIR, f"{name}_leg_r.png"))

        # Neutral composite check: parts must rebuild the original sprite.
        rebuilt = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        rebuilt.alpha_composite(leg_l, (lL, leg_top))
        rebuilt.alpha_composite(leg_r, (rL, leg_top))
        rebuilt.alpha_composite(bottom, (0, body_bottom))
        rebuilt.alpha_composite(body_top, (0, 0))
        diff = 0
        a = im.load()
        b = rebuilt.load()
        for y in range(H):
            for x in range(W):
                if a[x, y] != b[x, y]:
                    diff += 1
        print(f"{name}: parts written, neutral composite mismatched pixels = {diff}")


if __name__ == "__main__":
    main()

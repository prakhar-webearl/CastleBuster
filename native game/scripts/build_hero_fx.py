"""Home page hero powers: bakes the battle's own hit effect (engineHtml.ts: rolling fire, smoke, flash,
broken shock ring, streaking sparks) into film strips, one set per element.

  boom_<el>.webp    14 frames: the hit            charge_<el>.webp  14 frames: power gathers, then lets go
  orb_<el>.webp     soft light for the trail
  heal.webp         glowing green cross

Run from the project root: python3 scripts/build_hero_fx.py
"""
import os, sys
import numpy as np
from PIL import Image

OUT = 'assets/heroes/power_fx'
N, SIZE, SS = 14, 216, 2
PX = SIZE * SS
HALF = 1.75                       # half a frame, in blast radii
g = (np.arange(PX) + .5) / PX * 2 * HALF - HALF
X, Y = np.meshgrid(g, g)
AA = 2 * HALF / PX
# seconds after the hit, denser at the start where it is fast (TIMES in HeroTouch.tsx must match)
T = [.015, .045, .08, .12, .16, .21, .27, .33, .40, .48, .56, .65, .75, .85]

hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.

class Frame:
    def __init__(s): s.c = np.zeros((PX, PX, 3)); s.a = np.zeros((PX, PX))
    def over(s, col, m):
        m = np.clip(m, 0, 1); s.c = s.c * (1 - m[..., None]) + np.asarray(col) * m[..., None]; s.a = s.a * (1 - m) + m
    def glow(s, col, m):
        m = np.clip(m, 0, 1); s.c = s.c + np.asarray(col) * m[..., None]; s.a = 1 - (1 - s.a) * (1 - m)
    def image(s):
        edge = np.clip((HALF - np.maximum(abs(X), abs(Y))) / .22, 0, 1); edge = edge * edge * (3 - 2 * edge)
        a = s.a * edge
        rgb = np.clip(s.c / np.maximum(s.a, 1e-4)[..., None], 0, 1)
        im = np.dstack([rgb * a[..., None], a])            # shrink premultiplied, so no dark rims
        im = im.reshape(SIZE, SS, SIZE, SS, 4).mean((1, 3))
        al = im[..., 3:]
        return np.dstack([np.clip(im[..., :3] / np.maximum(al, 1e-4), 0, 1), al])

def ramp(r, stops):
    """Radial gradient: stops of (share of radius, colour, alpha)."""
    ks = [q[0] for q in stops]
    col = np.dstack([np.interp(r, ks, [hexc(q[1])[i] for q in stops]) for i in range(3)])
    return col, np.interp(r, ks, [q[2] for q in stops])

def ball(f, x, y, r, stops, k):
    c, a = ramp(np.hypot(X - x, Y - y) / max(r, 1e-3), stops); f.over(c, a * k)
soft = lambda x, y, r: np.exp(-((X - x) ** 2 + (Y - y) ** 2) / (r * r) * 2.6)
def seg(x0, y0, x1, y1, w0, w1):
    """A streak: thin tail at (x0,y0), thick head at (x1,y1)."""
    dx, dy = x1 - x0, y1 - y0; L = dx * dx + dy * dy + 1e-9
    u = np.clip(((X - x0) * dx + (Y - y0) * dy) / L, 0, 1)
    d = np.hypot(X - x0 - u * dx, Y - y0 - u * dy)
    return np.clip((w0 + (w1 - w0) * u - d) / AA + .5, 0, 1) * (.15 + .85 * u)
def poly(pts):
    """Convex shape, corners in order."""
    m = np.full((PX, PX), 9.)
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        nx, ny = by - ay, ax - bx; l = np.hypot(nx, ny)
        m = np.minimum(m, -((X - ax) * nx + (Y - ay) * ny) / l)
    return np.clip(m / AA + .5, 0, 1)
def star(x, y, r, rot, thin=.09):
    c, s = np.cos(rot), np.sin(rot); u, v = (X - x) * c + (Y - y) * s, -(X - x) * s + (Y - y) * c
    arm = lambda p, q: np.clip(1 - abs(p) / r, 0, 1) ** 1.4 * np.exp(-(q / (r * thin * np.clip(1.05 - abs(p) / r, .05, 1))) ** 2)
    return np.clip(arm(u, v) + arm(v, u) + soft(x, y, r * .3), 0, 1)

EL = {
    # rolling ball: core, hot, body, edge | smoke | streaks
    'fire':  dict(b=('#FFFBE0', '#FDE047', '#F97316', '#991B1B'), smoke='#2A2A30', sm=.62, sp=('#FEF08A', '#FB923C', '#FFF7D6')),
    'ice':   dict(b=('#FFFFFF', '#CFF3FF', '#5CC8FF', '#1D6FC4'), smoke='#DDF3FF', sm=.55, sp=('#F0F9FF', '#7DD3FC', '#BAE6FD')),
    'magic': dict(b=('#FFFFFF', '#F5C8FF', '#B04DFF', '#4C159B'), smoke='#3B1D6E', sm=.5, sp=('#FAE8FF', '#E879F9', '#C4A2FF')),
    'gold':  dict(b=('#FFFFFF', '#FFF2A8', '#FFB92E', '#B05A0A'), smoke='#B99A6A', sm=.3, sp=('#FFFDE0', '#FDE047', '#FFC23D')),
    'water': dict(b=('#FFFFFF', '#CFF7FF', '#38BDF8', '#0E5FA8'), smoke='#E6FAFF', sm=.5, sp=('#F0FDFF', '#7DE3FF', '#38BDF8')),
    'sand':  dict(b=('#FFF6DC', '#F6D68E', '#D39A4A', '#8A5A22'), smoke='#D9B276', sm=.85, sp=('#FFF0C4', '#F2CC74', '#C98F3F')),
    'shine': dict(b=('#FFFFFF', '#FFFFFF', '#CFE3F5', '#7F9DBB'), smoke='#C9D8E6', sm=.3, sp=('#FFFFFF', '#E2F0FF', '#B9D4EE')),
    'volt':  dict(b=('#FFFFFF', '#D6E8FF', '#5B9BFF', '#2740B8'), smoke='#2B3358', sm=.5, sp=('#FFFFFF', '#93C5FD', '#C7DDFF')),
}

def boom(name):
    e = EL[name]; rng = np.random.RandomState(sum(map(ord, name)) + 7); rot = rng.rand() * 6.28
    body = [(0, e['b'][0], 1), (.24, e['b'][1], .98), (.52, e['b'][2], .9), (.78, e['b'][3], .5), (1, e['b'][3], 0)]
    lobe = [(0, e['b'][1], 1), (.35, e['b'][2], .95), (.72, e['b'][2], .5), (1, e['b'][3], 0)]   # outer licks: no dark rims between them
    ns = {'gold': 12, 'sand': 10, 'shine': 12}.get(name, 20)
    ang = -np.pi * rng.uniform(.02, .98, ns); spd = rng.uniform(3.4, 6.6, ns); life = rng.uniform(.3, .62, ns)
    shards = [(-np.pi * rng.uniform(.06, .94), rng.uniform(1.7, 3.4), rng.uniform(.1, .18), rng.rand() * 6.28, rng.uniform(-7, 7)) for _ in range(9)]
    fr = []
    for t in T:
        f = Frame(); pr = t / .9; out = 1 - (1 - min(1, t / .5)) ** 3
        # smoke / mist / dust rolls out, rises and thins
        n = 8 if name == 'sand' else 6; big = 1.35 if name == 'sand' else 1
        for p in range(n):
            wob = np.sin(rot * 5 + p * 2.7); a = p / n * 6.283 + rot
            sx = np.cos(a) * (.22 + .4 * out) * big + wob * pr * .16; sy = np.sin(a) * (.16 + .26 * out) - pr * pr * .7 - pr * .2
            sr = (.3 + .1 * wob + .42 * out) * (1.1 if name == 'sand' else 1)
            ball(f, sx, sy, sr, [(0, e['smoke'], 1), (.55, e['smoke'], .5), (1, e['smoke'], 0)], min(1, t / .1) * (1 - pr) ** 1.1 * e['sm'])
        # the rolling ball: swells fast, climbs, burns out from the edges
        if t < .5:
            q = t / .5; sw = 1 - (1 - min(1, q * 2.4)) ** 3; k = {'gold': .8, 'shine': .75, 'water': .95, 'sand': .85, 'ice': 1}.get(name, 1.28)
            for p in (1, 2, 3, 4, 5, 6, 0):
                wob = np.sin(rot * 7 + p * 3.1); a = p / 7 * 6.283 + rot * 1.7
                burn = max(0, 1 - q * (1.05 + .35 * abs(wob)))
                if burn <= 0: continue
                reach = 0 if p == 0 else (.34 + .14 * wob) * sw
                r = (.95 if p == 0 else .56 + .12 * wob) * sw * (.45 + .55 * burn) * k
                ball(f, np.cos(a) * reach * k, np.sin(a) * reach * .8 * k - q * q * .55, r * (.82 if p == 0 else 1), body if p == 0 else lobe, min(1, burn * 1.5))
        # its own matter
        if name == 'ice':
            for a, v, z, r0, vr in shards:
                x, y = np.cos(a) * v * t * (1 - t * .5), np.sin(a) * v * t + 2.6 * t * t; al = np.clip((.72 - t) * 4, 0, 1); r = r0 + vr * t
                P = [(x + np.cos(r + w) * z * l, y + np.sin(r + w) * z * l) for w, l in ((0, 1.5), (1.2, .7), (np.pi, 1.2), (5.0, .7))]
                f.over(hexc('#BFEBFF'), poly(P) * al); f.over(hexc('#FFFFFF'), poly([P[0], P[1], P[2]]) * al * .75)
        if name == 'water':
            for i, (a, v, z, r0, vr) in enumerate(shards + [(b[0] * .9 - .15, b[1] * 1.25, b[2] * .8, 0, 0) for b in shards]):
                x, y = np.cos(a) * v * t * .85, np.sin(a) * v * 1.25 * t + 5.4 * t * t; al = np.clip((.66 - t) * 5, 0, 1); r = z * .78
                f.over(hexc('#2FA9EE'), np.clip((r - np.hypot(X - x, Y - y)) / AA + .5, 0, 1) * al)
                f.over(hexc('#E8FBFF'), np.clip((r * .55 - np.hypot(X - x + r * .25, Y - y + r * .25)) / AA + .5, 0, 1) * al * .95)
        if name == 'volt' and t < .5:
            # arcs jump in towards the middle: the magnet's pull
            for k in range(6):
                rr = np.random.RandomState(int(t * 1000) + k * 13); a = k / 6 * 6.283 + rr.rand() * .7; R = 1.45 * (1 - t * 1.2)
                pts = [(np.cos(a) * R * (1 - i / 5) + rr.uniform(-.1, .1) * (0 < i < 5), np.sin(a) * R * (1 - i / 5) + rr.uniform(-.1, .1) * (0 < i < 5)) for i in range(6)]
                for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                    d = np.clip(1 - t * 1.9, 0, 1); m = seg(ax, ay, bx, by, .03, .03) / 1.0
                    f.glow(hexc('#6FA8FF'), seg(ax, ay, bx, by, .075, .075) * .5 * d); f.over(hexc('#FFFFFF'), m * d)
        # streaking sparks
        for i in range(ns):
            L = life[i]
            if t >= L: continue
            drag = (1 - np.exp(-3.2 * t)) / 3.2; tb = max(0, t - .085); db = (1 - np.exp(-3.2 * tb)) / 3.2
            gx = lambda d, tt: (np.cos(ang[i]) * spd[i] * d, np.sin(ang[i]) * spd[i] * d + 1.7 * tt * tt)
            (x0, y0), (x1, y1) = gx(db, tb), gx(drag, t); fade = min(1, (1 - t / L) * 1.8)
            f.glow(hexc(e['sp'][1]), soft(x1, y1, .13) * .55 * fade); f.over(hexc(e['sp'][i % 3]), seg(x0, y0, x1, y1, .006, .05) * fade)
        if name in ('magic', 'shine', 'gold'):
            for i in range(7):
                a = i / 7 * 6.283 + rot; d = (.35 + .85 * out) * (1 + .2 * np.sin(i * 5)); tw = np.clip(np.sin((pr * 1.15 + i * .06) * np.pi), 0, 1)
                f.glow(hexc(e['sp'][0]), star(np.cos(a) * d, np.sin(a) * d * .85 - .25 * pr, .26 * tw + .02, .3 * i) * tw)
        if name == 'shine' and t < .42:
            k = 1 - t / .42; f.glow((1, 1, 1), star(0, 0, 1.6 * (1 - .4 * (1 - k)), .2 + t, .07) * k); f.glow((1, 1, 1), star(0, 0, 1.1, .985 + t, .06) * k * .8)
        # flash, and a broken shock ring
        if t < .13: f.glow(hexc(e['b'][1]), soft(0, 0, .75 + t * 5) * (1 - t / .13) * .95)
        if t < .34:
            w = t / .34; R = .4 + w * 1.05 if name != 'volt' else 1.4 - w * 1.2; d = np.hypot(X, Y); th = np.arctan2(Y, X)
            gap = np.clip(np.sin(th * 3 + rot + w * 2) * 1.6 - .5, 0, 1) if name != 'volt' else .25
            f.glow(hexc(e['sp'][0]), np.exp(-((d - R) / (.055 * (1 - w * .5))) ** 2) * (1 - w) * .75 * gap)
        fr.append(f.image())
    return fr

def charge(name):
    """Frames 0-10: light streams in from all round and an orb grows; 11-13: it lets go."""
    e = EL[name]; rng = np.random.RandomState(sum(map(ord, name))); M = 26
    a0 = rng.rand(M) * 6.28; st = rng.uniform(-.12, .68, M); R0 = rng.uniform(1.0, 1.55, M)
    fr = []
    for k in range(N):
        f = Frame()
        if k < 11:
            u = (k + .5) / 11; gr = u ** .8; pulse = 1 + .08 * np.sin(k * 2.4)
            f.glow(hexc(e['b'][2]), soft(0, 0, (.3 + .55 * gr) * pulse) * .75 * min(1, u * 3))
            for i in range(M):
                q = (u - st[i]) / .34
                if not 0 < q < 1: continue
                at = lambda v: (np.cos(a0[i] + v * v * 1.5) * R0[i] * (1 - v ** 1.7), np.sin(a0[i] + v * v * 1.5) * R0[i] * (1 - v ** 1.7))
                (x0, y0), (x1, y1) = at(max(0, q - .16)), at(q); al = min(1, q * 4)
                f.glow(hexc(e['b'][2]), soft(x1, y1, .13) * .6 * al); f.over(hexc(e['sp'][i % 3]), seg(x0, y0, x1, y1, .006, .042) * al)
            ball(f, 0, 0, (.12 + .34 * gr) * pulse, [(0, e['b'][0], 1), (.45, e['b'][1], .95), (.75, e['b'][2], .6), (1, e['b'][2], 0)], min(1, u * 4) * .9)
        else:
            v = (k - 10) / 3.4; f.glow(hexc(e['b'][1]), soft(0, 0, .55 + .6 * v) * (1 - v) * 1.0)
            f.glow((1, 1, 1), star(0, 0, 1.5 * (1 - v * .4), a0[1], .07) * (1 - v)); f.glow(hexc(e['b'][1]), star(0, 0, 1.1, a0[1] + .785, .07) * (1 - v) * .9)
            for i in range(12):
                a = i / 12 * 6.283 + a0[0]; r1 = (.55 + 1.05 * v) * (1 + .25 * np.sin(i * 4)); r0 = r1 * (.35 + .4 * v)
                f.over(hexc(e['sp'][i % 3]), seg(np.cos(a) * r0, np.sin(a) * r0, np.cos(a) * r1, np.sin(a) * r1, .006, .04) * (1 - v))
        fr.append(f.image())
    return fr

def strip(frames, path, q=84):
    Image.fromarray((np.concatenate(frames, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(path, quality=q, method=6, alpha_quality=90)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, e in EL.items():
        strip(boom(name), f'{OUT}/boom_{name}.webp'); strip(charge(name), f'{OUT}/charge_{name}.webp')
        f = Frame(); f.glow(hexc(e['b'][2]), soft(0, 0, 1.25) * .75); f.glow(hexc(e['b'][1]), soft(0, 0, .6) * .9)
        Image.fromarray((f.image() * 255).astype(np.uint8), 'RGBA').resize((64, 64), Image.LANCZOS).save(f'{OUT}/orb_{name}.webp', quality=88)
    f = Frame(); box = lambda w, h: np.clip((np.minimum(w - abs(X), h - abs(Y))) / AA + .5, 0, 1)
    f.glow(hexc('#4ADE50'), soft(0, 0, 1.3) * .7); f.over(hexc('#2FAE3E'), np.maximum(box(.3, .86), box(.86, .3))); f.over(hexc('#D9FFC9'), np.maximum(box(.2, .76), box(.76, .2)))
    Image.fromarray((f.image() * 255).astype(np.uint8), 'RGBA').resize((80, 80), Image.LANCZOS).save(f'{OUT}/heal.webp', quality=90)

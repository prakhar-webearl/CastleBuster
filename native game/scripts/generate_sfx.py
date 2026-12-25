#!/usr/bin/env python3
"""
Procedural sound-effect generator for Ironfort.

Every effect in assets/audio/*.wav (except menu_theme.mp3) is synthesised here
from scratch: no samples, no licences to track. Re-run after tweaking a recipe:

    python3 scripts/generate_sfx.py            # writes all sounds
    python3 scripts/generate_sfx.py shot_wizard  # writes just the named ones

Output: mono, 44.1 kHz (battle sounds 32 kHz), 16-bit WAV, loudness-matched per group so nothing jumps
out of the mix (UI quiet, battle punchy, stingers in between).
"""
import os
import sys
import wave
import zlib

import numpy as np
from scipy import signal

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio')
RNG = np.random.default_rng(7)


# ---------------------------------------------------------------- primitives
def T(dur):
    return np.arange(int(SR * dur)) / SR


def noise(dur):
    return RNG.uniform(-1, 1, int(SR * dur))


def sine(freq, dur, phase=0.0):
    """Sine with a constant or per-sample (array) frequency."""
    n = int(SR * dur)
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)


def saw(freq, dur):
    n = int(SR * dur)
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    ph = np.cumsum(f) / SR
    return 2 * (ph - np.floor(ph + 0.5))


def sweep(a, b, dur, curve=1.0):
    """Exponential-ish glide from a to b."""
    x = np.linspace(0, 1, int(SR * dur)) ** curve
    return a * (b / a) ** x


def exp_env(dur, decay, attack=0.002):
    t = T(dur)
    env = np.exp(-t / decay)
    if attack > 0:
        env *= np.clip(t / attack, 0, 1)
    return env


def adsr(dur, a, d, s, r):
    n = int(SR * dur)
    env = np.full(n, s, dtype=float)
    na, nd, nr = int(SR * a), int(SR * d), int(SR * r)
    if na:
        env[:na] = np.linspace(0, 1, na)
    if nd:
        env[na:na + nd] = np.linspace(1, s, len(env[na:na + nd]))
    if nr:
        env[-nr:] *= np.linspace(1, 0, nr)
    return env


def lp(x, fc, order=2):
    sos = signal.butter(order, min(fc, SR * 0.45), 'low', fs=SR, output='sos')
    return signal.sosfilt(sos, x)


def hp(x, fc, order=2):
    sos = signal.butter(order, fc, 'high', fs=SR, output='sos')
    return signal.sosfilt(sos, x)


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos')
    return signal.sosfilt(sos, x)


def sweep_filter(x, f_start, f_end, kind='low', curve=1.0, block=256, width=0.5):
    """Time-varying filter (cutoff glides f_start -> f_end), state carried per block."""
    out = np.zeros_like(x)
    n = len(x)
    zi = None
    for i in range(0, n, block):
        frac = (i / max(1, n - 1)) ** curve
        fc = f_start * (f_end / f_start) ** frac
        if kind == 'band':
            lo, hi = fc * (1 - width), fc * (1 + width)
            sos = signal.butter(2, [max(20, lo), min(hi, SR * 0.45)], 'band', fs=SR, output='sos')
        else:
            sos = signal.butter(2, min(fc, SR * 0.45), kind, fs=SR, output='sos')
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        out[i:i + block], zi = signal.sosfilt(sos, x[i:i + block], zi=zi)
    return out


def resonator(x, freq, q=30):
    b, a = signal.iirpeak(freq, q, fs=SR)
    return signal.lfilter(b, a, x)


def bell(freq, dur, decay=0.5, partials=((1, 1), (2.76, 0.45), (5.4, 0.25), (8.93, 0.12))):
    out = np.zeros(int(SR * dur))
    for ratio, amp in partials:
        if freq * ratio < SR * 0.45:
            out += amp * sine(freq * ratio, dur) * exp_env(dur, decay / (1 + 0.6 * ratio), 0.001)
    return out * tail_taper(len(out))


def tail_taper(n, frac=0.3):
    """Cosine fade over the last `frac` of a sound so nothing cuts off with a click."""
    env = np.ones(n)
    k = max(1, int(n * frac))
    env[-k:] = 0.5 * (1 + np.cos(np.linspace(0, np.pi, k)))
    return env


def brass(freq, dur, bright=2500, vib=0.0):
    """Saw-based brass: filter opens with the attack, slight vibrato."""
    t = T(dur)
    f = freq * (1 + vib * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.25, 0, 1))
    tone = 0.6 * saw(f, dur) + 0.4 * saw(f * 1.004, dur)
    env = adsr(dur, 0.035, 0.12, 0.8, min(0.25, dur * 0.4))
    tone = sweep_filter(tone * env, 500, bright, 'low', curve=0.35)
    return lp(tone, bright * 1.4)


def pluck(freq, dur, damp=0.996):
    """Karplus-Strong string."""
    n = int(SR * dur)
    period = int(SR / freq)
    buf = RNG.uniform(-1, 1, period)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % period]
        buf[i % period] = damp * 0.5 * (buf[i % period] + buf[(i + 1) % period])
    return out


def crackle(dur, rate, decay=0.004, lo=800, hi=6000, fade=0.4):
    """Random small impulses (embers, debris, grit)."""
    n = int(SR * dur)
    out = np.zeros(n)
    count = int(rate * dur)
    for _ in range(count):
        pos = RNG.integers(0, n)
        ln = int(SR * decay * RNG.uniform(0.5, 2))
        seg = RNG.uniform(-1, 1, ln) * np.exp(-np.arange(ln) / (ln / 4 + 1)) * RNG.uniform(0.3, 1)
        end = min(n, pos + ln)
        out[pos:end] += seg[:end - pos]
    out = bp(out, lo, hi)
    return out * np.exp(-T(dur) / max(0.01, fade * dur))


def thump(f0, f1, dur, decay):
    return sine(sweep(f0, f1, dur, 0.4), dur) * exp_env(dur, decay, 0.001)


def reverb(x, size=0.6, mix=0.25, tone=4000):
    ln = int(SR * size)
    ir = RNG.uniform(-1, 1, ln) * np.exp(-np.arange(ln) / (SR * size / 5))
    ir = lp(ir, tone)
    ir[: int(SR * 0.012)] = 0  # pre-delay
    wet = signal.fftconvolve(np.concatenate([x, np.zeros(ln)]), ir)[: len(x) + ln]
    wet /= (np.max(np.abs(wet)) + 1e-9)
    dry = np.concatenate([x, np.zeros(ln)])
    dry /= (np.max(np.abs(dry)) + 1e-9)
    out = dry * (1 - mix) + wet * mix
    # trim the silent end of the tail
    idx = np.where(np.abs(out) > 0.002)[0]
    return out[: idx[-1] + 1] if len(idx) else out


def mix(*parts):
    n = max(len(p) for p in parts)
    out = np.zeros(n)
    for p in parts:
        out[: len(p)] += p
    return out


def at(x, delay):
    return np.concatenate([np.zeros(int(SR * delay)), x])


def sat(x, drive=1.5):
    return np.tanh(x * drive) / np.tanh(drive)


def finish(x, rms_db, fade_ms=6):
    x = np.asarray(x, dtype=float)
    x = x - np.mean(x)
    x = hp(x, 30)
    f = max(int(SR * fade_ms / 1000), int(len(x) * 0.08))
    if len(x) > 2 * f:
        x[-f:] *= 0.5 * (1 + np.cos(np.linspace(0, np.pi, f)))
        x[:32] *= np.linspace(0, 1, 32)
    # Loudness-match on the loudest 150 ms (or whole sound if shorter), allow
    # at most ~3 dB of soft limiting so transients keep their punch.
    win = max(64, min(int(SR * 0.15), len(x)))
    sq = np.convolve(x ** 2, np.ones(win) / win, mode='valid')
    rms = np.sqrt(np.max(sq)) + 1e-9
    peak = np.max(np.abs(x)) + 1e-9
    gain = min((10 ** (rms_db / 20)) / rms, 1.4 * 0.97 / peak)
    x = x * gain
    return 0.97 * np.tanh(x / 0.97)


def balance(x, weight, bright=0.6):
    """Phone speakers play almost nothing below ~250 Hz, and a sound that is mostly that is a dull thud
    on them (and all such sounds are alike). The part below 300 Hz gets only `weight` of the energy of
    the rest, which holds what makes a sound its own; `bright` lifts the crisp range."""
    x = np.asarray(x, dtype=float)
    x = x / (np.max(np.abs(x)) + 1e-9)
    low = signal.sosfilt(signal.butter(4, 300, 'low', fs=SR, output='sos'), x)
    high = signal.sosfilt(signal.butter(4, 300, 'high', fs=SR, output='sos'), x)
    # (a little of the bass comes back as overtones a phone can play)
    env = low / (np.max(np.abs(low)) + 1e-9)
    high = high + bp(np.tanh(env * 4), 300, 1000) * np.max(np.abs(high)) * 0.35
    low *= min(1.0, np.sqrt(weight * np.sum(high ** 2) / (np.sum(low ** 2) + 1e-12)))
    out = low + high + bp(high, 1500, 6000) * bright
    return out / (np.max(np.abs(out)) + 1e-9)


def boom_finish(x, db, amount=0.9, bright=0.6):
    """Finish of everything that hits, fires or bursts. amount: how heavy it may be (0..1)."""
    return finish(sat(balance(x, 0.3 + 0.35 * amount, bright), 1.9), db)


BATTLE_FILES = ('drop', 'aim_', 'shot_', 'hit_', 'wall_', 'crumble_', 'crack_', 'boat_', 'collapse', 'crew_', 'splash', 'plop')


def write(name, x):
    path = os.path.join(OUT, name + '.wav')
    rate = SR
    if name.startswith(BATTLE_FILES):   # many files: 32 kHz keeps the app small
        rate = 32000
        # tripled around the block, so a loop stays seamless through the filter
        src = np.tile(x, 3) if name.endswith('_loop') else x
        y = signal.resample_poly(src, 320, 441)
        x = y[len(y) // 3: 2 * (len(y) // 3)] if name.endswith('_loop') else y
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(data.tobytes())
    print(f'{name:16s} {len(x) / rate:5.2f}s')


UI = -15
STING = -13
BATTLE = -10

# ---------------------------------------------------------------------- UI
def s_tap():
    d = 0.09
    body = sine(sweep(720, 380, d, 0.5), d) * exp_env(d, 0.022, 0.0008)
    click = hp(noise(d), 2500) * exp_env(d, 0.003, 0.0003) * 0.35
    wood = resonator(noise(d) * exp_env(d, 0.004), 1150, 12) * 0.5
    return finish(mix(body, click, wood), UI)


def s_select():
    d = 0.14
    a = sine(sweep(880, 1320, 0.05), 0.05) * exp_env(0.05, 0.03, 0.001)
    b = bell(1760, 0.12, 0.09, ((1, 1), (2.0, 0.25)))
    click = hp(noise(d), 3000) * exp_env(d, 0.002) * 0.3
    return finish(mix(a, at(b, 0.035), click), UI + 1)


def s_back():
    d = 0.11
    body = sine(sweep(520, 260, d, 0.6), d) * exp_env(d, 0.03, 0.001)
    wood = resonator(noise(d) * exp_env(d, 0.004), 700, 10) * 0.4
    return finish(mix(body, wood), UI - 1)


def s_coin():
    d = 0.55
    a = bell(1975, 0.09, 0.08, ((1, 1), (2.4, 0.3), (4.1, 0.15)))
    b = bell(2637, d - 0.07, 0.3, ((1, 1), (2.4, 0.35), (4.1, 0.2), (6.3, 0.1)))
    return finish(reverb(mix(a, at(b, 0.07)), 0.5, 0.18), STING - 2)


def s_gem():
    notes = [1568, 2093, 2637, 3136]
    parts = [at(bell(f, 0.4, 0.25, ((1, 1), (3.0, 0.3))), i * 0.05) for i, f in enumerate(notes)]
    shimmer = hp(noise(0.6), 6000) * exp_env(0.6, 0.15, 0.05) * 0.15
    return finish(reverb(mix(*parts, shimmer), 0.7, 0.3), STING - 2)


def s_unlock():
    clk = mix(resonator(noise(0.04) * exp_env(0.04, 0.003), 2600, 8),
              at(resonator(noise(0.04) * exp_env(0.04, 0.003), 1800, 8), 0.06))
    rise = [at(bell(f, 0.45, 0.25), 0.12 + i * 0.07) for i, f in enumerate([784, 1047, 1568])]
    return finish(reverb(mix(clk * 0.8, *rise), 0.6, 0.25), STING - 1)


def s_claim():
    notes = [523, 659, 784, 1047, 1319]
    parts = [at(bell(f, 0.6, 0.3), i * 0.06) for i, f in enumerate(notes)]
    coins = [at(s_coin_raw(), 0.3 + i * 0.07) * 0.35 for i in range(4)]
    chord = at(sum(brass(f, 0.55, 3000) for f in (523, 659, 784)) * 0.25, 0.3)
    return finish(reverb(mix(*parts, *coins, chord), 0.8, 0.25), STING)


def s_coin_raw():
    return bell(RNG.uniform(2400, 2900), 0.25, 0.12, ((1, 1), (2.4, 0.3)))


# --------------------------------------------------------------- stingers
def drum(f0=110, f1=55, d=0.6, decay=0.18, snare=0.25):
    body = thump(f0, f1, d, decay)
    skin = bp(noise(d), 150, 1500) * exp_env(d, 0.05, 0.001) * snare
    return sat(body + skin, 1.6)


def cymbal(d=1.6, decay=0.5):
    n = hp(noise(d), 4500)
    metal = sum(np.sign(sine(f, d)) for f in (3120, 4370, 5170, 6890)) * 0.08
    return (n * 0.8 + hp(metal, 3000)) * exp_env(d, decay, 0.002)


def s_turn():
    a = bell(659, 0.5, 0.35)
    b = bell(988, 0.7, 0.45)
    knock = drum(160, 90, 0.25, 0.06, 0.1) * 0.5
    return finish(reverb(mix(knock, a, at(b, 0.13)), 0.7, 0.25), STING - 1)


def s_round_start():
    hits = mix(drum(), at(drum(), 0.16) * 0.8)
    horn = at(mix(brass(196, 0.7, 1800, 0.006), brass(294, 0.7, 1800, 0.006) * 0.8), 0.3)
    return finish(reverb(balance(mix(hits, horn * 0.6), 0.6, 0.2), 0.9, 0.22), STING)


def s_match_start():
    roll = mix(*[at(drum(120, 60, 0.35, 0.1, 0.4) * (0.5 + 0.1 * i), i * 0.09) for i in range(5)])
    boom = at(drum(90, 40, 1.0, 0.35, 0.3), 0.5)
    chord = at(mix(*(brass(f, 1.2, 2600, 0.008) * a for f, a in ((131, 1), (196, 0.9), (262, 0.8), (330, 0.6)))), 0.5)
    crash = at(cymbal(1.4, 0.45) * 0.35, 0.5)
    return finish(reverb(balance(mix(roll, boom, chord * 0.55, crash), 0.6, 0.2), 1.2, 0.25), STING + 1)


def s_victory():
    seq = [(392, 0.0, 0.16), (523, 0.15, 0.16), (659, 0.30, 0.16), (784, 0.45, 1.3)]
    lead = mix(*[at(brass(f, d, 3400, 0.01), s) for f, s, d in seq])
    harm = at(mix(*(brass(f, 1.3, 2600, 0.008) for f in (262, 330, 392))) * 0.5, 0.45)
    drums = mix(drum(), at(drum(), 0.3), at(drum(100, 45, 0.9, 0.3), 0.45))
    crash = at(cymbal(1.8, 0.6) * 0.4, 0.45)
    sparkle = at(mix(*[at(bell(f, 0.5, 0.25), i * 0.05) for i, f in enumerate([1568, 2093, 2637, 3136])]) * 0.3, 0.5)
    return finish(reverb(balance(mix(lead, harm, drums * 0.7, crash, sparkle), 0.5, 0.2), 1.3, 0.25), STING + 1)


def s_defeat():
    seq = [(392, 0.0, 0.32), (370, 0.32, 0.32), (349, 0.64, 0.32), (330, 0.96, 1.1)]
    parts = []
    for f, s, d in seq:
        tone = brass(f / 2, d, 1100, 0.0)
        wah = 0.65 + 0.35 * np.sin(2 * np.pi * 4.5 * T(d))
        parts.append(at(tone * wah, s))
    thud = at(drum(80, 40, 0.8, 0.3, 0.15) * 0.7, 0.96)
    return finish(reverb(balance(mix(*parts, thud), 0.6, 0.2), 1.0, 0.22, 2500), STING)


def s_startup():
    boom = drum(70, 35, 1.2, 0.4, 0.2)
    rise = sweep_filter(noise(0.7), 300, 6000, 'band', 1.0, width=0.4) * adsr(0.7, 0.6, 0.0, 1.0, 0.1) * 0.25
    chord = at(mix(*(bell(f, 1.2, 0.7) for f in (523, 659, 784, 1047))), 0.6)
    return finish(reverb(balance(mix(boom, rise, chord * 0.6), 0.5, 0.2), 1.2, 0.3), STING)


# ------------------------------------------------------------- gadgets etc.
def s_shield():
    d = 1.2
    clang = bell(420, d, 0.5, ((1, 1), (2.71, 0.6), (5.13, 0.4), (8.4, 0.25), (11.2, 0.12)))
    hum = sine(220, d) * (0.6 + 0.4 * sine(7, d)) * adsr(d, 0.05, 0.1, 0.5, 0.4) * 0.35
    zap = sweep_filter(noise(d), 4000, 900, 'band', 0.5, width=0.3) * exp_env(d, 0.15) * 0.3
    return finish(reverb(mix(clang, hum, zap), 0.7, 0.2), BATTLE - 2)


def s_gadget():
    clicks = mix(*[at(resonator(noise(0.03) * exp_env(0.03, 0.002), 1900 - i * 300, 10), i * 0.06) for i in range(3)])
    clunk = at(mix(thump(180, 90, 0.25, 0.06), resonator(noise(0.25) * exp_env(0.25, 0.01), 600, 6) * 0.6), 0.2)
    servo = sine(sweep(300, 700, 0.18), 0.18) * adsr(0.18, 0.02, 0.02, 0.7, 0.05) * 0.25
    return finish(balance(mix(clicks, servo, clunk), 0.5), BATTLE - 3)


def s_portal():
    d = 0.8
    whoosh = sweep_filter(noise(d), 400, 4500, 'band', 0.8, width=0.5) * adsr(d, 0.15, 0.1, 0.8, 0.45)
    tones = mix(*[at(bell(f, 0.6, 0.3, ((1, 1), (2, 0.3))), 0.1 + i * 0.06) for i, f in enumerate([880, 1175, 1480, 1760])])
    return finish(reverb(mix(whoosh * 0.6, tones * 0.5), 0.8, 0.3), BATTLE - 3)


# ----------------------------------------------------------------- shots
def s_shot_cannon():
    d = 1.0
    crack = hp(noise(0.05), 1500) * exp_env(0.05, 0.006, 0.0005)
    boom = thump(95, 38, d, 0.22)
    blast = sweep_filter(noise(d), 4000, 180, 'low', 0.4) * exp_env(d, 0.18, 0.001)
    body = sat(boom * 1.2 + blast * 0.9, 2.2)
    return boom_finish(reverb(mix(body, crack * 0.6), 0.9, 0.2, 2500), BATTLE)


def s_shot_bomb():
    d = 0.9
    thoomp = thump(150, 60, 0.5, 0.1)
    tube = resonator(noise(0.5) * exp_env(0.5, 0.03), 240, 5) * 0.8
    fuse = at(crackle(0.55, 160, 0.002, 2500, 9000, 0.7) * 0.6 + hp(noise(0.55), 5000) * exp_env(0.55, 0.25) * 0.15, 0.12)
    return boom_finish(reverb(mix(sat(thoomp + tube, 1.8), fuse), 0.6, 0.18), BATTLE - 1)


def s_shot_arrow():
    twang = pluck(98, 0.4, 0.993) * exp_env(0.4, 0.12)
    twang = lp(twang, 2500)
    whoosh = sweep_filter(noise(0.4), 2200, 700, 'band', 0.7, width=0.45) * adsr(0.4, 0.04, 0.05, 0.8, 0.3)
    volley = mix(whoosh, at(whoosh, 0.05) * 0.7, at(whoosh, 0.1) * 0.5)
    return finish(mix(twang * 1.1, at(volley * 0.6, 0.02)), BATTLE - 3)


def s_shot_magic():
    d = 0.75
    t = T(d)
    f = sweep(300, 1400, d, 0.6)
    mod = sine(f * 1.5, d) * 3.0 * np.exp(-t / 0.3)
    fm = np.sin(2 * np.pi * np.cumsum(f) / SR + mod) * adsr(d, 0.01, 0.1, 0.6, 0.4)
    vib = 1 + 0.08 * np.sin(2 * np.pi * 11 * t)
    sparkle = mix(*[at(bell(RNG.uniform(2000, 4200), 0.3, 0.12), RNG.uniform(0.05, 0.45)) * 0.25 for _ in range(7)])
    swirl = sweep_filter(noise(d), 600, 5000, 'band', 0.8, width=0.3) * adsr(d, 0.05, 0.1, 0.6, 0.4) * 0.35
    return finish(reverb(mix(fm * vib * 0.7, sparkle, swirl), 0.8, 0.3), BATTLE - 2)


def s_shot_frost():
    d = 0.75
    wind = sweep_filter(noise(d), 5000, 1800, 'band', 0.6, width=0.5) * adsr(d, 0.04, 0.1, 0.7, 0.45)
    glass = mix(*[at(bell(RNG.uniform(2500, 5200), 0.35, 0.1, ((1, 1), (2.3, 0.4), (3.9, 0.2))), RNG.uniform(0.0, 0.4)) * 0.3 for _ in range(9)])
    chill = sine(sweep(1600, 900, d), d) * adsr(d, 0.02, 0.1, 0.3, 0.4) * 0.15
    return finish(reverb(mix(wind * 0.8, glass, chill), 0.9, 0.32, 7000), BATTLE - 2)


def s_shot_fire():
    d = 0.85
    roar = lp(noise(d), 1400) * adsr(d, 0.06, 0.15, 0.7, 0.5)
    roar *= 0.75 + 0.25 * lp(np.abs(noise(d)), 25) * 4
    whoosh = sweep_filter(noise(d), 600, 2600, 'band', 0.6, width=0.6) * adsr(d, 0.05, 0.1, 0.5, 0.5) * 0.5
    pops = crackle(d, 70, 0.003, 1000, 7000, 0.8) * 0.8
    puff = thump(120, 60, 0.3, 0.07) * 0.6
    return finish(sat(mix(roar * 1.2, whoosh, pops, puff), 1.5), BATTLE - 1)


# --------------------------------------------------------------- impacts
def s_hit_explosion():
    d = 1.7
    crack = hp(noise(0.06), 1200) * exp_env(0.06, 0.008, 0.0005)
    boom = thump(80, 28, d, 0.35)
    blast = sweep_filter(noise(d), 6000, 150, 'low', 0.35) * exp_env(d, 0.35, 0.001)
    rumble = lp(noise(d), 180) * exp_env(d, 0.6, 0.02) * 2.0
    debris = at(crackle(1.2, 60, 0.006, 600, 4000, 0.6) * 0.6, 0.15)
    body = sat(boom * 1.3 + blast + rumble, 2.4)
    return boom_finish(reverb(mix(body, crack * 0.7, debris), 1.1, 0.22, 2200), BATTLE + 1)


def s_hit_ground():
    d = 0.7
    thud = thump(85, 40, d, 0.12)
    dirt = lp(noise(d), 900) * exp_env(d, 0.12, 0.002)
    grit = at(crackle(0.5, 50, 0.003, 800, 4000, 0.5) * 0.5, 0.05)
    return boom_finish(mix(sat(thud + dirt, 1.6), grit), BATTLE - 4)


def s_hit_magic():
    d = 1.1
    burst = sweep_filter(noise(d), 7000, 600, 'band', 0.5, width=0.5) * exp_env(d, 0.18, 0.001)
    boom = thump(110, 45, d, 0.18) * 0.9
    chord = mix(*[bell(f, d, 0.4, ((1, 1), (2, 0.3), (3, 0.15))) for f in (740, 932, 1109, 1480)]) * 0.25
    down = sine(sweep(1600, 300, 0.5), 0.5) * exp_env(0.5, 0.15) * 0.25
    return boom_finish(reverb(mix(sat(mix(boom, burst), 1.6), chord, down), 1.0, 0.32), BATTLE)


def s_hit_frost():
    d = 1.1
    thud = thump(120, 60, 0.4, 0.08)
    shatter = mix(*[at(resonator(noise(0.08) * exp_env(0.08, 0.004), RNG.uniform(2200, 8000), 25), RNG.uniform(0, 0.35)) * RNG.uniform(0.4, 1) for _ in range(28)])
    glass = hp(noise(d), 3500) * exp_env(d, 0.12, 0.001) * 0.4
    tinkle = mix(*[at(bell(RNG.uniform(3000, 6000), 0.3, 0.08), RNG.uniform(0.15, 0.6)) * 0.15 for _ in range(8)])
    return boom_finish(reverb(mix(thud, shatter * 0.8, glass, tinkle), 0.8, 0.22, 7000), BATTLE)


def s_hit_fire():
    d = 1.5
    boom = thump(75, 30, d, 0.3)
    blast = sweep_filter(noise(d), 4000, 300, 'low', 0.4) * exp_env(d, 0.3, 0.001)
    whoomp = sweep_filter(noise(d), 300, 1500, 'band', 0.4, width=0.6) * adsr(d, 0.04, 0.2, 0.3, 0.9) * 0.7
    sizzle = crackle(d, 110, 0.003, 1500, 8000, 0.8) * 0.7
    return boom_finish(reverb(mix(sat(boom * 1.2 + blast + whoomp, 2.0), sizzle), 1.0, 0.2, 2500), BATTLE + 1)


def s_hit_energy():
    d = 1.0
    boom = thump(100, 40, d, 0.2)
    elec = noise(d) * (0.5 + 0.5 * np.sign(sine(sweep(110, 40, d), d)))
    elec = bp(elec, 800, 6000) * exp_env(d, 0.2, 0.001) * 0.7
    zap = saw(sweep(2400, 200, 0.3), 0.3) * exp_env(0.3, 0.08) * 0.4
    return boom_finish(reverb(sat(mix(boom * 1.1, elec, lp(zap, 5000)), 1.8), 0.7, 0.2), BATTLE)


def s_hit_arrow():
    d = 0.35
    thunk = mix(*[resonator(noise(d) * exp_env(d, 0.006), f, 14) * a for f, a in ((190, 1), (430, 0.6), (900, 0.3))])
    knock = thump(240, 140, d, 0.03) * 0.6
    quiver = sine(sweep(130, 120, d), d) * exp_env(d, 0.1) * 0.3 * (1 + 0.5 * sine(28, d))
    # the head bites in: a woody tock and a splinter or two, then the shaft trembles
    bite = norm(piece('wood', 0.45)) * 0.9
    snap = at(crackle(0.2, 60, 0.003, 1500, 6000) * 1.2, 0.01)
    return boom_finish(mix(norm(hp(thunk, 280)) * 0.6, knock * 0.25, quiver * 0.25, bite, snap), BATTLE - 3, 0.2)


# ------------------------------------------------------------ destruction
def s_crew_down():
    d = 1.0
    whistle = sine(sweep(1400, 220, 0.6, 0.7), 0.6) * adsr(0.6, 0.02, 0.1, 0.7, 0.15) * 0.4
    thud = at(mix(thump(140, 60, 0.4, 0.08), lp(noise(0.4), 700) * exp_env(0.4, 0.05) * 0.6), 0.55)
    stars = at(mix(*[at(bell(f, 0.4, 0.2), i * 0.08) for i, f in enumerate([2093, 1760, 2093])]) * 0.25, 0.65)
    return boom_finish(reverb(mix(whistle, thud, stars), 0.6, 0.2), BATTLE - 3)


# ----------------------------------------------------------------- engine
def s_engine_loop():
    """Seamless diesel + track-clank loop. Input is tiled 3x and the middle
    period is kept, so every filter is in steady state and the seam is clean."""
    L = 2.0                      # loop length: 80 firing cycles, 12 track clanks
    n = int(SR * L)
    fire = 40.0                  # firing rate (Hz)
    t = np.arange(3 * n) / SR
    # Combustion impulses with a 4-cylinder unevenness pattern.
    pulses = np.zeros(3 * n)
    pattern = (1.0, 0.82, 0.93, 0.76)
    period = SR / fire
    k = 0
    while k * period < 3 * n:
        idx = int(round(k * period))
        if idx < 3 * n:
            pulses[idx] = pattern[k % 4]
        k += 1
    base_noise = RNG.uniform(-1, 1, n)
    noise3 = np.tile(base_noise, 3)
    burst = signal.lfilter([1.0], [1.0, -0.985], pulses)          # exhaust pressure decay
    exhaust = lp(noise3 * burst * 0.6 + burst * 0.8, 520, 4)
    exhaust = resonator(exhaust, 85, 3) * 1.5 + exhaust
    rumble = lp(noise3, 90) * 2.2
    # Mechanical clatter gated by the firing cycle.
    clatter = hp(noise3, 2500) * (0.5 + 0.5 * np.sin(2 * np.pi * fire * t)) ** 4 * 0.10
    # Track links clanking over the sprockets (6 Hz).
    clank = np.zeros(3 * n)
    cp = SR / 6.0
    k = 0
    while k * cp < 3 * n:
        clank[int(k * cp)] = 1.0 if k % 2 == 0 else 0.7
        k += 1
    clank = resonator(signal.lfilter([1.0], [1.0, -0.96], clank) * noise3, 1350, 9) * 0.5
    clank = clank + resonator(signal.lfilter([1.0], [1.0, -0.9], np.roll(clank, 300)), 620, 6) * 0.2
    sig = sat(exhaust + rumble * 0.4, 1.4) + clatter + clank
    sig = balance(sig, 0.9, 0.2)[n:2 * n]
    sig = sig - np.mean(sig)
    win = int(SR * 0.15)
    rms = np.sqrt(np.mean(sig ** 2)) + 1e-9
    sig *= (10 ** (-17 / 20)) / rms
    peak = np.max(np.abs(sig))
    if peak > 0.89:
        sig *= 0.89 / peak
    return sig  # no fades: it must loop


def s_engine_rev():
    """Starter cough + rev blip played when the rig starts rolling."""
    d = 0.7
    t = T(d)
    rpm = 28 + 30 * np.exp(-((t - 0.25) / 0.14) ** 2) + 10 * np.clip(t / 0.15, 0, 1)
    ph = np.cumsum(rpm) / SR
    pulses = (np.diff(np.floor(ph), prepend=0) > 0).astype(float)
    burst = signal.lfilter([1.0], [1.0, -0.985], pulses)
    sig = lp(noise(d) * burst * 0.6 + burst * 0.8, 650, 4)
    sig = resonator(sig, 95, 3) * 1.4 + sig
    sig = sat(sig, 1.5) * adsr(d, 0.01, 0.1, 0.9, 0.25)
    cough = thump(90, 50, 0.2, 0.05) * 0.6
    return finish(balance(mix(cough, sig), 0.9, 0.3), BATTLE - 3)


# ------------------------------------------------------ building blocks for hero sounds
def norm(x):
    return np.asarray(x, dtype=float) / (np.max(np.abs(x)) + 1e-9)


def whoosh(d, f0, f1, width=0.45, peak=0.4):
    """One swing through the air."""
    t = np.linspace(0, 1, int(SR * d))
    env = np.where(t < peak, (t / peak) ** 1.6, ((1 - t) / (1 - peak)) ** 1.3)
    return norm(sweep_filter(noise(d), f0, f1, 'band', 1.0, width=width) * env)


def spin(d, rate, f0, f1, slow=0.6):
    """Something spinning as it flies: the air beats, and slows down."""
    beat = np.sin(np.pi * np.cumsum(np.linspace(rate, rate * slow, int(SR * d))) / SR) ** 4
    return norm(sweep_filter(noise(d), f0, f1, 'band', 1.0, width=0.5) * (0.15 + beat) * adsr(d, 0.02, 0.05, 0.9, d * 0.6))


def clank(f, d=0.5, decay=0.18, ring=((1, 1), (1.48, 0.6), (2.31, 0.7), (3.74, 0.45), (5.2, 0.3))):
    hit_ = resonator(noise(d) * exp_env(d, 0.003, 0.0003), f * 2.2, 5)
    return norm(norm(bell(f, d, decay, ring)) * 0.8 + norm(hit_) * 0.6)


def links(d, rate, f0=1700, fade=0.8):
    """Chain links rattling."""
    out = np.zeros(int(SR * d))
    t = 0.0
    while t < d - 0.05:
        c = clank(f0 * RNG.uniform(0.8, 1.5), 0.09, 0.025) * RNG.uniform(0.35, 1)
        i = int(t * SR)
        out[i:i + len(c)] += c[: len(out) - i]
        t += RNG.uniform(0.6, 1.4) / rate
    return norm(out * np.exp(-T(d) / (fade * d)))


def gunshot(f0=160, d=0.5, bright=7000, decay=0.07):
    crack = hp(noise(0.04), 1800) * exp_env(0.04, 0.005, 0.0002)
    blast = sweep_filter(noise(d), bright, 260, 'low', 0.35) * exp_env(d, decay, 0.0005)
    return norm(mix(norm(blast), norm(thump(f0, f0 * 0.4, d, decay * 1.2)) * 0.9, norm(crack) * 0.7))


def bubbles(d, n, lo=350, hi=1300):
    out = np.zeros(int(SR * d))
    for _ in range(n):
        ln = RNG.uniform(0.035, 0.09)
        f = RNG.uniform(lo, hi)
        b = sine(sweep(f, f * RNG.uniform(1.4, 2.1), ln), ln) * np.sin(np.pi * np.linspace(0, 1, int(SR * ln))) * RNG.uniform(0.4, 1)
        i = RNG.integers(0, max(1, len(out) - len(b)))
        out[i:i + len(b)] += b
    return norm(out)


def motor(d, f0, f1, curve=1.0):
    f = sweep(f0, f1, d, curve)
    buzz = saw(f, d) * 0.6 + np.sign(sine(f * 2.02, d)) * 0.25
    teeth = bp(noise(d), 1500, 5000) * (0.5 + 0.5 * np.sign(sine(f * 0.5, d)))
    return norm(lp(buzz, 2600) + teeth * 0.35)


def glass(n, spread, lo=2200, hi=5200, d=0.3, decay=0.1):
    return norm(mix(*[at(bell(RNG.uniform(lo, hi), d, decay, ((1, 1), (2.3, 0.4), (3.9, 0.2))), RNG.uniform(0, spread)) * RNG.uniform(0.4, 1) for _ in range(n)]))


def slam(f0=150, d=0.6, decay=0.1):
    """Body of a hard hit: attack click, mid knock and low thump."""
    click = hp(noise(0.02), 1500) * exp_env(0.02, 0.003, 0.0002)
    knock = bp(noise(d), 200, 1300) * exp_env(d, decay * 0.45, 0.0005)
    return norm(mix(norm(thump(f0, f0 * 0.4, d, decay)), norm(knock) * 0.8, norm(click) * 0.5))


# -------------------------------------------------------- aiming: the weapon gets ready
AIM = UI + 1


def aim_out(x, size=0.35, wet=0.12):
    return boom_finish(reverb(norm(x), size, wet), AIM, 0.2)


def s_aim_bow():
    d = 0.75
    t = T(d)
    rate = np.cumsum(np.linspace(26, 75, len(t))) / SR
    creak = bp(noise(d), 380, 2400) * np.clip(np.sin(2 * np.pi * rate), 0, 1) ** 6
    string = sine(sweep(170, 420, d, 0.8), d) * 0.22
    return aim_out(mix(norm(creak), string) * adsr(d, 0.04, 0.1, 0.9, 0.2))


def s_aim_heavy():
    roll = lp(noise(0.7), 700) * (0.5 + 0.5 * sine(sweep(9, 15, 0.7), 0.7)) * adsr(0.7, 0.08, 0.1, 0.8, 0.25)
    return aim_out(mix(clank(330, 0.4, 0.1) * 0.6, norm(roll) * 0.8, at(clank(260, 0.35, 0.08), 0.34) * 0.5))


def s_aim_fuse():
    strike = bp(noise(0.12), 2500, 8000) * np.linspace(0.2, 1, int(SR * 0.12))
    fizz = hp(noise(0.85), 4200) * (0.6 + 0.4 * lp(noise(0.85), 40) * 12) * adsr(0.85, 0.02, 0.12, 0.5, 0.3)
    return aim_out(mix(norm(strike) * 0.7, at(norm(fizz) * 0.6, 0.1), at(crackle(0.8, 120, 0.002, 2500, 9000, 0.9) * 1.6, 0.1)))


def s_aim_magic():
    d = 0.9
    tones = mix(*[at(sine(f * (1 + 0.004 * np.sin(2 * np.pi * 6 * T(d - s))), d - s) * adsr(d - s, 0.12, 0.05, 0.8, 0.3), s) for f, s in ((392, 0), (587, 0.12), (784, 0.24), (1175, 0.36))])
    return aim_out(mix(norm(tones) * 0.7, glass(8, 0.6, 2400, 4600) * 0.35), 0.7, 0.3)


def s_aim_frost():
    d = 0.85
    ice = crackle(d, 60, 0.004, 2200, 8000, 2.0)
    breath = sweep_filter(noise(d), 1800, 5200, 'band', 1.0, width=0.35) * adsr(d, 0.3, 0.05, 0.9, 0.3)
    return aim_out(mix(norm(ice) * 0.8, norm(breath) * 0.4, glass(6, 0.6, 3200, 6000) * 0.4), 0.6, 0.25)


def s_aim_fire():
    d = 0.85
    flame = lp(noise(d), 1500) * (0.55 + 0.45 * norm(lp(noise(d), 18))) * adsr(d, 0.16, 0.1, 0.8, 0.3)
    ignite = whoosh(0.3, 500, 2400) * 0.6
    return aim_out(mix(norm(flame), ignite, crackle(d, 60, 0.003, 1200, 7000, 0.9) * 1.4))


def s_aim_blade():
    d = 0.7
    scrape = sweep_filter(noise(0.25), 2500, 7000, 'band', 1.0, width=0.25) * adsr(0.25, 0.03, 0.02, 0.9, 0.1)
    ring = mix(*[sine(f, d) * a for f, a in ((2350, 1), (3720, 0.6), (5410, 0.35))]) * exp_env(d, 0.2, 0.01)
    return aim_out(mix(norm(scrape) * 0.8, at(norm(ring) * 0.45, 0.12)))


def s_aim_gun():
    click = clank(900, 0.12, 0.02)
    clack = clank(520, 0.18, 0.035)
    rise = sine(sweep(260, 620, 0.45), 0.45) * adsr(0.45, 0.1, 0.05, 0.8, 0.2) * 0.2
    return aim_out(mix(click * 0.8, at(clack, 0.12), at(rise, 0.2)))


def s_aim_chain():
    swings = mix(*[at(whoosh(0.28, 400, 1100), i * 0.26) * (0.6 + 0.15 * i) for i in range(3)])
    return aim_out(mix(links(0.95, 17, 1500, 1.5) * 0.7, swings * 0.6))


def s_aim_drill():
    d = 0.85
    return aim_out(motor(d, 60, 340, 0.7) * adsr(d, 0.05, 0.05, 0.9, 0.2))


def s_aim_water():
    d = 0.8
    slosh = sweep_filter(noise(d), 500, 1400, 'band', 1.0, width=0.5) * (0.4 + 0.6 * np.abs(sine(2.6, d))) * adsr(d, 0.1, 0.1, 0.8, 0.3)
    return aim_out(mix(bubbles(d, 13) * 0.8, norm(slosh) * 0.5))


def s_aim_sand():
    d = 0.85
    grains = hp(noise(d), 3000) * (0.4 + 0.6 * np.abs(sine(sweep(2, 6, d), d)))
    return aim_out(norm(grains * adsr(d, 0.2, 0.05, 0.9, 0.3)) + whoosh(d, 500, 1300) * 0.4)


def s_aim_drum():
    gaps, t, hits = 0.13, 0.0, []
    for i in range(9):
        tap = norm(bp(noise(0.2), 500, 3000) * exp_env(0.2, 0.012, 0.0004)) * 0.6 + norm(sine(430, 0.2) * exp_env(0.2, 0.04, 0.001)) * 0.5
        hits.append(at((norm(drum(190, 120, 0.2, 0.05, 0.35)) + tap) * (0.3 + i * 0.08), t))
        t += gaps
        gaps *= 0.86
    return aim_out(mix(*hits))


def s_aim_mirror():
    d = 0.8
    glint = mix(*[sine(f, d) * a for f, a in ((2093, 1), (3136, 0.7), (4186, 0.5))]) * adsr(d, 0.3, 0.05, 0.8, 0.35) * (0.7 + 0.3 * sine(13, d))
    return aim_out(mix(norm(glint) * 0.6, glass(7, 0.5, 3600, 6500) * 0.5), 0.7, 0.3)


def s_aim_magnet():
    d = 0.85
    hum = saw(sweep(85, 175, d), d) * (0.6 + 0.4 * sine(sweep(6, 18, d), d))
    return aim_out(mix(norm(lp(hum, 1600)) * adsr(d, 0.12, 0.05, 0.9, 0.2), at(clank(700, 0.2, 0.04), 0.5) * 0.3))


def s_aim_sonic():
    d = 0.9
    ring = mix(*[sine(f, d) for f in (880, 886, 1760)])
    return aim_out(norm(ring) * adsr(d, 0.01, 0.2, 0.7, 0.4) * np.linspace(0.6, 1, int(SR * d)), 0.6, 0.2)


def s_aim_steam():
    d = 0.8
    hiss = bp(noise(d), 2500, 8000) * adsr(d, 0.25, 0.05, 0.8, 0.15)
    piston = mix(*[at(slam(180, 0.15, 0.03), i * 0.2) * (0.5 + 0.15 * i) for i in range(3)])
    return aim_out(mix(norm(hiss) * 0.45, piston * 0.8))


def s_aim_full():
    return finish(mix(clank(1400, 0.16, 0.03) * 0.7, bell(1760, 0.2, 0.08, ((1, 1), (2, 0.2))) * 0.4), AIM - 2)


# ------------------------------------------------------------- one launch per hero
SHOT = BATTLE - 2


def s_shot_scrap_raider():       # pipe wrench, tumbling
    return finish(mix(spin(0.6, 15, 500, 1500), clank(620, 0.3, 0.07) * 0.5), SHOT)


def s_shot_frost_wastelander():  # flame-tipped spear
    return finish(mix(whoosh(0.5, 900, 2600), norm(lp(noise(0.5), 1200) * exp_env(0.5, 0.14, 0.03)) * 0.5, crackle(0.5, 80, 0.003, 1500, 7000) * 1.2, slam(170, 0.2, 0.04) * 0.4), SHOT)


def s_shot_crystal_breaker():    # ray gun
    d = 0.55
    ray = sine(sweep(2600, 420, d, 0.5) * (1 + 0.1 * sine(38, d)), d) * exp_env(d, 0.17, 0.001)
    return boom_finish(reverb(mix(norm(ray) * 0.8, gunshot(190, 0.3, 5000, 0.04) * 0.6, glass(6, 0.25) * 0.35), 0.6, 0.22), SHOT, 0.5)


def s_shot_lava_forged():        # long rifle
    return boom_finish(reverb(mix(gunshot(170, 0.5, 9000, 0.06), at(clank(1300, 0.15, 0.02) * 0.3, 0.24)), 0.9, 0.25, 4000), SHOT + 1, 0.7)


def s_shot_wasteland_chief():    # heavy anchor spear
    return boom_finish(mix(whoosh(0.65, 260, 900), links(0.6, 14, 900) * 0.4, slam(130, 0.35, 0.07) * 0.7), SHOT, 0.6)


def s_shot_ice_pickaxer():       # ice axe
    return finish(reverb(mix(spin(0.55, 11, 900, 2800), glass(7, 0.35, 3000, 6000) * 0.45), 0.6, 0.22, 7000), SHOT)


def s_shot_arctic_harpooner():   # harpoon gun: gas pop, then the line runs out
    line_ = hp(noise(0.45), 2500) * (0.4 + 0.6 * np.sign(sine(sweep(70, 35, 0.45), 0.45))) * exp_env(0.45, 0.2)
    return boom_finish(mix(gunshot(210, 0.3, 4200, 0.035), at(norm(line_) * 0.4, 0.05), whoosh(0.4, 1500, 700) * 0.4), SHOT, 0.6)


def s_shot_frost_brawler():      # grappling hook on a rope
    return finish(mix(whoosh(0.28, 400, 1200), at(whoosh(0.45, 700, 1700), 0.17), at(clank(1050, 0.25, 0.05) * 0.5, 0.2)), SHOT)


def s_shot_steam_juggernaut():   # rocket fist
    d = 0.75
    steam = bp(noise(d), 1200, 6500) * exp_env(d, 0.22, 0.004)
    return boom_finish(mix(slam(140, 0.5, 0.1), norm(steam) * 0.75, clank(240, 0.3, 0.06) * 0.4), SHOT + 1, 0.8)


def s_shot_drill_miner():        # thrown drill
    d = 0.7
    return boom_finish(mix(motor(d, 190, 420, 0.5) * adsr(d, 0.03, 0.05, 0.9, 0.35) * 0.8, whoosh(0.5, 400, 1300) * 0.5, slam(150, 0.2, 0.04) * 0.5), SHOT, 0.4)


def s_shot_crystal_miner():      # crystal pickaxe
    return finish(reverb(mix(spin(0.6, 9, 450, 1500), at(clank(1480, 0.45, 0.14), 0.02) * 0.4, glass(4, 0.3, 2000, 3400) * 0.3), 0.6, 0.2), SHOT)


def s_shot_sonic_striker():      # tuning fork: a ringing pulse
    d = 0.8
    f = sweep(1250, 520, d, 0.5)
    pulse = sine(f, d) * (0.5 + 0.5 * sine(sweep(34, 12, d), d)) * exp_env(d, 0.26, 0.002)
    return finish(reverb(mix(norm(pulse), norm(mix(sine(880, d), sine(887, d)) * exp_env(d, 0.3)) * 0.5, slam(220, 0.2, 0.03) * 0.5), 0.8, 0.25), SHOT)


def s_shot_iron_bastion():       # shield bash, then the axe flies
    return boom_finish(mix(clank(290, 0.6, 0.16) * 0.8, slam(150, 0.3, 0.05) * 0.7, at(spin(0.5, 13, 500, 1500), 0.08) * 0.8), SHOT, 0.5)


def s_shot_plasma_gunner():      # drill gun: triple pulse
    one = norm(sweep_filter(saw(sweep(1900, 260, 0.16, 0.5), 0.16), 7000, 900, 'low') * exp_env(0.16, 0.05, 0.001))
    return boom_finish(reverb(mix(*[at(mix(one, slam(230, 0.12, 0.02) * 0.6), i * 0.075) * (1 - 0.12 * i) for i in range(3)]), 0.5, 0.18), SHOT, 0.4)


def s_shot_amethyst_mage():      # deep staff spell with a choir
    d = 0.95
    choir = mix(*[saw(f * (1 + 0.006 * np.sin(2 * np.pi * 5 * T(d) + i)), d) for i, f in enumerate((220, 277, 330, 440))])
    choir = bp(choir, 500, 1500) * adsr(d, 0.09, 0.1, 0.8, 0.45)
    return finish(reverb(mix(norm(choir) * 0.8, whoosh(0.7, 500, 2600) * 0.5, glass(6, 0.5, 1800, 3600) * 0.35), 0.9, 0.3), SHOT)


def s_shot_scrap_cleaver():      # cleaver, fast chops of air
    return finish(mix(spin(0.5, 19, 1300, 3600), norm(sine(2900, 0.35) * exp_env(0.35, 0.09, 0.004)) * 0.3), SHOT)


def s_shot_chain_hooker():       # chain pays out
    return finish(mix(links(0.75, 34, 1300, 0.9), whoosh(0.5, 450, 1200) * 0.7), SHOT)


def s_shot_magma_blaster():      # magma cannon: wet, hot thoomp
    d = 0.8
    gloop = norm(sine(sweep(420, 130, 0.28, 0.6), 0.28) * adsr(0.28, 0.005, 0.05, 0.8, 0.12))
    roar = lp(noise(d), 1300) * exp_env(d, 0.24, 0.004)
    return boom_finish(mix(slam(120, 0.5, 0.11), gloop * 0.7, norm(roar) * 0.7, crackle(d, 70, 0.003, 1200, 6000) * 1.2), SHOT + 1, 0.8)


def s_shot_forge_hammer():       # sledgehammer, slow and heavy
    return boom_finish(mix(whoosh(0.75, 180, 700, 0.55, 0.55), at(whoosh(0.4, 300, 800), 0.28) * 0.5, clank(210, 0.5, 0.12) * 0.35), SHOT, 0.6)


def s_shot_molten_caster():      # ladle flings molten metal
    d = 0.75
    sizzle = hp(noise(d), 3500) * exp_env(d, 0.3, 0.05)
    return finish(mix(whoosh(0.45, 500, 1500), clank(820, 0.3, 0.07) * 0.4, at(bubbles(0.35, 6, 200, 600), 0.05) * 0.5, norm(sizzle) * 0.35), SHOT)


def s_shot_crome_prophet():      # mirror flash
    d = 0.8
    beam = mix(*[sine(sweep(f * 0.6, f, d, 0.3), d) for f in (1568, 2349, 3136)]) * exp_env(d, 0.28, 0.004)
    return finish(reverb(mix(norm(beam) * 0.7, glass(9, 0.35, 3500, 7000) * 0.5, whoosh(0.4, 1800, 5000) * 0.4), 0.9, 0.32, 8000), SHOT)


def s_shot_dune_stalker():       # sandstorm
    d = 0.85
    storm = bp(noise(d), 900, 5200) * (0.5 + 0.5 * norm(lp(noise(d), 14))) * adsr(d, 0.08, 0.1, 0.8, 0.4)
    return finish(mix(norm(storm), whoosh(0.7, 350, 1500) * 0.7, slam(160, 0.2, 0.04) * 0.4), SHOT)


def s_shot_water_keeper():       # water jet
    d = 0.75
    jet = sweep_filter(noise(d), 900, 3200, 'band', 0.6, width=0.6) * adsr(d, 0.015, 0.1, 0.7, 0.4)
    return finish(mix(norm(jet), bubbles(0.6, 12, 400, 1500) * 0.6, slam(200, 0.15, 0.03) * 0.4), SHOT)


def s_shot_magnet_scavenger():   # magnet pulse
    d = 0.7
    wob = saw(sweep(320, 90, d, 0.7), d) * (0.5 + 0.5 * sine(sweep(30, 9, d), d)) * exp_env(d, 0.25, 0.003)
    return boom_finish(mix(norm(lp(wob, 2200)), clank(480, 0.35, 0.08) * 0.5), SHOT, 0.5)


def s_shot_wardrum_bruiser():    # war drum: DUM-dum
    def beat(f, d):              # the skin's slap over the drum's body
        slap = norm(bp(noise(d), 700, 3500) * exp_env(d, 0.012, 0.0004))
        skin = norm(mix(sine(f * 2.4, d), sine(f * 3.6, d) * 0.6) * exp_env(d, 0.09, 0.001))
        return norm(norm(drum(f, f * 0.5, d, 0.14, 0.3)) + skin * 0.7 + slap * 0.6)
    return boom_finish(reverb(mix(beat(150, 0.6), at(beat(190, 0.4), 0.15) * 0.7), 0.8, 0.18, 3500), SHOT + 1, 0.5)


# ------------------------------------------------------------- impacts by weapon
def s_hit_iron():                # cannon ball on masonry
    return boom_finish(reverb(mix(slam(125, 0.9, 0.16), clank(230, 0.5, 0.1) * 0.35, norm(sweep_filter(noise(0.9), 5000, 220, 'low', 0.35) * exp_env(0.9, 0.16, 0.0005)) * 0.8, at(crackle(0.8, 60, 0.006, 500, 3500), 0.06) * 0.9), 0.8, 0.18, 2500), BATTLE + 1, 1.0)


def s_hit_blade():               # axe / cleaver bites
    return boom_finish(mix(slam(230, 0.35, 0.05) * 0.5, clank(1150, 0.5, 0.15) * 0.9, norm(sweep_filter(noise(0.15), 6000, 2000, 'band', width=0.4) * exp_env(0.15, 0.03, 0.0003)) * 0.6), BATTLE - 1, 0.5)


def s_hit_hammer():              # sledge: deep clang and crunch
    return boom_finish(reverb(mix(slam(110, 0.8, 0.17), clank(185, 0.9, 0.26) * 0.75, at(crackle(0.6, 70, 0.007, 400, 2800), 0.04) * 1.1), 0.7, 0.18, 3000), BATTLE + 1, 1.0)


def s_hit_tool():                # wrench / pickaxe
    return boom_finish(mix(slam(200, 0.4, 0.06) * 0.5, clank(560, 0.45, 0.08), at(clank(790, 0.3, 0.06), 0.12) * 0.7, at(crackle(0.4, 50, 0.005, 800, 4000), 0.03) * 0.8), BATTLE - 1, 0.6)


def s_hit_drill():               # bores in, then breaks through
    d = 0.45
    bore = motor(d, 330, 150, 0.6) * adsr(d, 0.002, 0.05, 0.9, 0.1)
    return boom_finish(mix(slam(190, 0.2, 0.04) * 0.7, bore * 0.8, crackle(0.6, 150, 0.005, 700, 4500, 0.9) * 1.2, at(slam(130, 0.6, 0.12), 0.3)), BATTLE, 0.7)


def s_hit_chain():               # hook bites, chain piles up
    return boom_finish(mix(slam(190, 0.4, 0.06) * 0.5, clank(430, 0.4, 0.07) * 0.6, at(links(0.6, 30, 1400, 0.7), 0.04)), BATTLE - 1, 0.6)


def s_hit_harpoon():             # spear point: thunk and quiver
    d = 0.55
    quiver = sine(sweep(210, 190, d), d) * (0.5 + 0.5 * sine(sweep(34, 20, d), d)) * exp_env(d, 0.15)
    ring = norm(sine(620, d) * (0.5 + 0.5 * sine(sweep(34, 20, d), d)) * exp_env(d, 0.13))
    return boom_finish(mix(slam(230, 0.35, 0.05) * 0.6, clank(840, 0.25, 0.05) * 0.7, norm(quiver) * 0.2, ring * 0.3, at(tumble('stone', 5, 0.25, 0.6), 0.04) * 0.45), BATTLE - 1, 0.3)


def s_hit_bullet():              # rifle round: crack and ricochet
    rico = sine(sweep(3400, 1200, 0.4, 0.6), 0.4) * exp_env(0.4, 0.11, 0.004)
    return boom_finish(mix(slam(240, 0.3, 0.04) * 0.5, norm(hp(noise(0.1), 1500) * exp_env(0.1, 0.012, 0.0002)), at(norm(rico) * 0.6, 0.03), crackle(0.4, 80, 0.004, 900, 5000) * 0.8), BATTLE - 1, 0.5)


def s_hit_sonic():               # pressure wave
    d = 0.9
    wub = sine(sweep(520, 170, d, 0.5), d) * (0.4 + 0.6 * np.abs(sine(sweep(16, 6, d), d))) * exp_env(d, 0.24, 0.001)
    return boom_finish(reverb(mix(slam(150, 0.5, 0.09), norm(wub) * 0.9, norm(sine(1320, d) * exp_env(d, 0.2)) * 0.2), 0.8, 0.22), BATTLE, 0.7)


def s_hit_water():               # water bursts on the wall
    d = 0.9
    burst = sweep_filter(noise(d), 4200, 700, 'band', 0.5, width=0.7) * exp_env(d, 0.17, 0.002)
    return boom_finish(mix(slam(190, 0.35, 0.05) * 0.7, norm(burst), at(bubbles(0.6, 12, 500, 1800), 0.12) * 0.45), BATTLE - 1, 0.5)


def s_hit_sand():
    d = 0.9
    burst = bp(noise(d), 700, 6000) * exp_env(d, 0.16, 0.002)
    return boom_finish(mix(slam(170, 0.4, 0.07), norm(burst) * 0.8, at(norm(hp(noise(0.7), 3500) * exp_env(0.7, 0.25, 0.05)), 0.1) * 0.35), BATTLE - 1, 0.7)


def s_hit_magnet():              # armour torn off
    d = 0.8
    tear = saw(sweep(240, 620, 0.3), 0.3) * (0.5 + 0.5 * np.sign(sine(43, 0.3))) * adsr(0.3, 0.01, 0.05, 0.9, 0.08)
    return boom_finish(mix(norm(lp(tear, 3000)) * 0.5, at(mix(slam(150, 0.4, 0.08), clank(380, d, 0.2) * 0.7, clank(610, 0.5, 0.12) * 0.4), 0.0), at(links(0.4, 24, 1100, 0.6), 0.22) * 0.4), BATTLE, 0.6)


def s_hit_drum():                # thunder beat
    d = 1.4
    roll = lp(noise(d), 420) * (0.5 + 0.5 * norm(lp(noise(d), 9))) * exp_env(d, 0.45, 0.02)
    return boom_finish(reverb(mix(slam(105, 0.9, 0.2), norm(drum(140, 55, 0.8, 0.22, 0.3)) * 0.8, norm(roll) * 0.6), 1.0, 0.22, 2200), BATTLE + 1, 1.1)


def s_hit_crystal():             # crystal bursts
    return boom_finish(reverb(mix(slam(180, 0.4, 0.07), glass(22, 0.3, 1800, 5200, 0.35, 0.09), norm(hp(noise(0.3), 3500) * exp_env(0.3, 0.05, 0.0005)) * 0.5), 0.8, 0.22, 7000), BATTLE, 0.6)


def s_hit_molten():              # molten splash and sizzle
    d = 1.2
    sizzle = hp(noise(d), 3000) * (0.6 + 0.4 * norm(lp(noise(d), 25))) * exp_env(d, 0.4, 0.02)
    return boom_finish(mix(slam(140, 0.6, 0.12), norm(lp(noise(0.5), 1800) * exp_env(0.5, 0.09, 0.001)) * 0.6, at(bubbles(0.5, 8, 180, 600), 0.05) * 0.5, norm(sizzle) * 0.4), BATTLE, 0.8)


# --------------------------------------------- walls: damaged, broken, floors falling
# Every wall sound is made of single pieces (a brick, a plank, a plate) knocking on something: a
# short tap that rings in the few tones such a piece has. Many of them falling make a wall break.
PIECE = {
    # tones of a piece (x its lowest), lowest tone of a big / small one (Hz), ring of a big / small one (s)
    'stone': ((1, 1.59, 2.31, 3.2, 4.4), (360, 1900), (0.026, 0.008)),
    'wood': ((1, 2.1, 2.9, 4.6, 6.1), (260, 1050), (0.045, 0.016)),
    'metal': ((1, 1.41, 1.93, 2.66, 3.47, 4.52, 5.9), (330, 1150), (0.20, 0.07)),
}


def wall_finish(x, db, weight=0.35, longest=1.4):
    """Keeps the crack of a wall in front: the thump below 300 Hz gets only `weight` of the energy
    of the rest (boom alone sounds like a muffled drum, above all on a phone)."""
    x = norm(x[: int(SR * longest)])
    low = lp(x, 300, 4)
    high = hp(x, 300, 4)
    low *= np.sqrt(weight * np.sum(high ** 2) / (np.sum(low ** 2) + 1e-9))
    # (the sharpest taps are rounded off, so all walls come out equally loud)
    return finish(sat(norm(mix(low, high, bp(high, 1400, 6000) * 0.8)), 2.6), db, 40)


def piece(kind, small, ring=1.0):
    """One piece knocking on the others. small: 0 = a big block, 1 = a chip."""
    tones, (f_big, f_small), (r_big, r_small) = PIECE[kind]
    f0 = f_big * (f_small / f_big) ** small * RNG.uniform(0.9, 1.1)
    r = r_big * (r_small / r_big) ** small * ring
    d = max(0.09, r * 6)
    out = np.zeros(int(SR * d))
    for i, k in enumerate(tones):
        f = f0 * k * RNG.uniform(0.96, 1.04)
        if f < 9000:
            out += sine(f, d, RNG.uniform(0, 6)) * exp_env(d, r / (1 + 0.5 * i), 0.0006) * RNG.uniform(0.5, 1) / (1 + 0.18 * i)
    # the tap itself, grittier for stone, and a scrape right after it
    tap = bp(noise(d), 500 if kind == 'wood' else 700, 6500) * exp_env(d, 0.004 if kind == 'metal' else 0.007, 0.0003)
    grit = bp(noise(d), 900, 4200) * exp_env(d, 0.022, 0.003)
    return norm(norm(out) + norm(tap) * (0.8 if kind == 'stone' else 0.55) + norm(grit) * (0.35 if kind == 'stone' else 0.12))


def tumble(kind, n, d, big=0.25, curve=1.7, fall=0.55):
    """n pieces coming down over d seconds: thick at first, then the last few, each with a bounce."""
    out = []
    for t in np.sort(RNG.uniform(0, 1, n) ** curve) * d:
        small = RNG.uniform(big, 1)
        a = RNG.uniform(0.35, 1) * (1.15 - 0.6 * small) * np.exp(-t / (fall * d + 0.01))
        c = piece(kind, small)
        out.append(at(c * a, t))
        hop = RNG.uniform(0.07, 0.15)
        out.append(at(c * a * 0.4, t + hop))
        if small > 0.6:
            out.append(at(c * a * 0.18, t + hop * 1.65))
    return norm(mix(*out))


def dust(d, decay, lo=1200, hi=5200):
    """Sand and dust pouring out after the pieces."""
    return norm(bp(noise(d), lo, hi) * (0.55 + 0.45 * norm(lp(noise(d), 18))) * exp_env(d, decay, 0.03))


def split(d=0.45, n=9):
    """Timber giving way: a creak that speeds up into snaps."""
    snaps = []
    for t in np.sort(RNG.uniform(0, 1, n) ** 1.5) * d * 0.8:
        c = bp(noise(0.05), 700, 5200) * exp_env(0.05, 0.005, 0.0002)
        snaps.append(at(norm(c) * RNG.uniform(0.4, 1) + norm(at(piece('wood', RNG.uniform(0.4, 1)), 0))[: len(c)] * 0.6, t))
    return norm(mix(*snaps))


def blow(kind, d=0.5):
    """The whole wall taking a hard hit."""
    body = {'stone': 135, 'wood': 165, 'metal': 145}[kind]
    crunch = sweep_filter(noise(d), 4200, 300, 'low', 0.4) * exp_env(d, 0.07 if kind == 'stone' else 0.045, 0.0006)
    return norm(mix(slam(body, d, 0.10), norm(piece(kind, 0.0, 1.2)) * 0.8, norm(piece(kind, 0.15)) * 0.5, norm(crunch) * (0.7 if kind == 'stone' else 0.4)))


# the shot touches the wall
def s_wall_wood():
    return wall_finish(mix(piece('wood', 0.05, 1.3), at(piece('wood', 0.4), 0.018) * 0.6, slam(200, 0.25, 0.04) * 0.6, at(tumble('wood', 4, 0.2, 0.6), 0.05) * 0.3), BATTLE - 3, 0.35, 0.45)


def s_wall_stone():
    return wall_finish(mix(piece('stone', 0.0, 1.3), at(piece('stone', 0.3), 0.012) * 0.7, slam(165, 0.3, 0.05) * 0.8, at(tumble('stone', 6, 0.25, 0.6), 0.04) * 0.4), BATTLE - 3, 0.35, 0.45)


def s_wall_metal():
    return wall_finish(mix(piece('metal', 0.1, 0.9), at(piece('metal', 0.55, 0.6), 0.015) * 0.4, slam(170, 0.3, 0.05) * 0.8), BATTLE - 3, 0.35, 0.45)


# part of the wall falls out, the rest holds
def s_crumble_wood():
    return wall_finish(mix(blow('wood', 0.35) * 0.55, split(0.35, 6) * 0.6, at(tumble('wood', 11, 0.6, 0.25), 0.07)), BATTLE - 1, 0.3, 0.95)


def s_crumble_stone():
    return wall_finish(mix(blow('stone', 0.4) * 0.6, at(tumble('stone', 18, 0.65, 0.2), 0.05), at(dust(0.8, 0.22), 0.05) * 0.22), BATTLE - 1, 0.3, 0.95)


def s_crumble_metal():
    return wall_finish(mix(blow('metal', 0.4) * 0.6, at(tumble('metal', 7, 0.55, 0.3), 0.06) * 0.8, at(tumble('stone', 6, 0.5, 0.5), 0.08) * 0.4), BATTLE - 1, 0.3, 0.95)


# the whole wall comes down
def broken_wood(n=20):
    return wall_finish(reverb(mix(blow('wood', 0.6), split(0.5, 12) * 0.9, at(tumble('wood', n, 0.95, 0.05), 0.12) * 0.95, dust(1.1, 0.25, 900, 3800) * 0.12), 0.35, 0.1, 3000), BATTLE + 1, 0.45)


def broken_stone(n=40):
    rumble = norm(bp(noise(1.3), 110, 620) * (0.55 + 0.45 * norm(lp(noise(1.3), 14))) * exp_env(1.3, 0.34, 0.02))
    return wall_finish(reverb(mix(blow('stone', 0.7), at(tumble('stone', n, 1.1, 0.0), 0.07), rumble * 0.6, at(dust(1.2, 0.35), 0.1) * 0.25), 0.4, 0.1, 2800), BATTLE + 1, 0.45)


def broken_metal(n=12):
    d = 0.4
    bend = norm(sweep_filter(saw(sweep(150, 95, d), d) + noise(d) * 0.6, 700, 1900, 'band', 1.0, width=0.4) * adsr(d, 0.02, 0.1, 0.6, 0.2))
    return wall_finish(reverb(mix(blow('metal', 0.6), bend * 0.35, at(tumble('metal', n, 0.95, 0.05), 0.1) * 0.85, at(tumble('stone', 12, 0.8, 0.4), 0.12) * 0.45), 0.4, 0.1, 3500), BATTLE + 1, 0.45)


def s_crack_wood():
    return broken_wood()


def s_crack_wood_2():
    return broken_wood(16)


def s_crack_stone():
    return broken_stone()


def s_crack_stone_2():
    return broken_stone(32)


def s_crack_metal():
    return broken_metal()


def s_crack_metal_2():
    return broken_metal(9)


def s_collapse():                # floors or the whole castle come down
    d = 2.3
    rumble = bp(noise(d), 100, 700) * (0.55 + 0.45 * norm(lp(noise(d), 11))) * adsr(d, 0.1, 0.3, 0.7, 1.4)
    falls = mix(*[at(blow(k, 0.5) * RNG.uniform(0.5, 1), t) for k, t in (('stone', 0.03), ('wood', 0.22), ('stone', 0.4), ('stone', 0.68), ('wood', 0.95), ('stone', 1.25))])
    return wall_finish(reverb(mix(norm(rumble) * 0.8, falls * 0.9, tumble('stone', 60, 1.8, 0.0, 1.1, 0.8) * 0.9, tumble('wood', 12, 1.5, 0.1, 1.2, 0.8) * 0.4, dust(2.2, 0.8) * 0.2), 0.6, 0.12, 2600), BATTLE + 1, 0.7, 2.4)


def s_drop():                    # a spent ball / tool drops on the road: soft and short
    dirt = bp(noise(0.22), 300, 2200) * exp_env(0.22, 0.03, 0.002)
    return finish(mix(piece('stone', 0.2, 0.8) * 0.5, norm(dirt), at(tumble('stone', 3, 0.12, 0.8), 0.04) * 0.3), BATTLE - 9)


def s_crew_hurt():               # a short cartoon "ugh"
    d = 0.26
    v = saw(sweep(235, 130, d, 0.8), d)
    v = norm(bp(v, 420, 900) + 0.6 * bp(v, 950, 1500)) * adsr(d, 0.012, 0.04, 0.8, 0.12)
    return finish(mix(v * 0.8, slam(210, 0.15, 0.03) * 0.8), BATTLE - 4)


# ---------------------------------------------------------------- water battles
def s_splash():                  # a shot goes in
    d = 1.2
    slap = norm(bp(noise(0.2), 500, 3500) * exp_env(0.2, 0.03, 0.0005))
    spray = sweep_filter(noise(d), 1300, 4200, 'band', 0.5, width=0.6) * adsr(d, 0.07, 0.15, 0.55, 0.8)
    rain = mix(*[at(bubbles(0.1, 1, 700, 2200), RNG.uniform(0.3, 1.0)) * RNG.uniform(0.2, 0.6) for _ in range(14)])
    plunge = norm(sine(sweep(330, 120, 0.35, 0.6), 0.35) * adsr(0.35, 0.005, 0.05, 0.8, 0.2))
    return boom_finish(mix(slap * 0.9, norm(spray) * 0.75, plunge * 0.6, rain * 0.5), BATTLE - 1, 0.4)


def s_plop():                    # a piece of wall goes in: a small splash, hardly a "bloop"
    slosh = norm(sweep_filter(noise(0.4), 700, 2600, 'band', 0.6, width=0.6) * adsr(0.4, 0.012, 0.06, 0.35, 0.3))
    drops = mix(*[at(bubbles(0.09, 1, 700, 1700), t) * 0.3 for t in (0.07, 0.15, 0.24)])
    return finish(mix(slosh, drops), BATTLE - 9)


def s_boat_go():                 # the castle pushes off
    d = 0.9
    surge = sweep_filter(noise(d), 350, 1500, 'band', 0.7, width=0.6) * adsr(d, 0.2, 0.1, 0.8, 0.5)
    groan = norm(bp(saw(sweep(95, 130, 0.5), 0.5), 250, 900) * adsr(0.5, 0.1, 0.05, 0.8, 0.2))
    return finish(mix(norm(surge), groan * 0.25, bubbles(0.8, 9, 300, 900) * 0.35), BATTLE - 4)


def s_boat_wave():               # a big wave rolls in, breaks and runs off
    d = 2.6
    swell = np.sin(np.pi * np.linspace(0, 1, int(SR * d)) ** 0.75) ** 1.6
    roar = norm(sweep_filter(noise(d), 260, 1500, 'band', 0.7, width=0.7)) * swell
    hiss = norm(bp(noise(d), 1800, 5200)) * np.roll(swell, int(SR * 0.22)) * np.linspace(0.3, 1, int(SR * d))
    under = norm(bp(noise(d), 60, 190)) * swell
    return finish(mix(roar, hiss * 0.4, under * 0.55, bubbles(2.4, 7, 300, 900) * 0.2), BATTLE - 3)


def s_boat_loop():
    """Seamless wash of water along a hull (2.4 s): wrapped noise, whole wave cycles."""
    n = int(SR * 2.4)
    t = np.arange(3 * n) / SR
    tiled = np.tile(RNG.uniform(-1, 1, n), 3)
    swell = 0.62 + 0.38 * np.sin(2 * np.pi * t * 2 / 2.4)
    lap = 0.5 + 0.5 * np.sin(2 * np.pi * t * 5 / 2.4 + 1)
    sig = norm(bp(tiled, 250, 1100)) * swell + norm(bp(tiled, 1400, 4200)) * 0.4 * lap
    gurgle = np.tile(np.concatenate([bubbles(2.3, 16, 260, 800), np.zeros(n - int(SR * 2.3))]), 3)
    sig = (sig + gurgle * 0.3)[n:2 * n]
    sig -= np.mean(sig)
    sig *= (10 ** (-19 / 20)) / (np.sqrt(np.mean(sig ** 2)) + 1e-9)
    return np.clip(sig, -0.95, 0.95)


RECIPES = {
    'tap': s_tap,
    'select': s_select,
    'back': s_back,
    'coin': s_coin,
    'gem': s_gem,
    'unlock': s_unlock,
    'claim': s_claim,
    'turn': s_turn,
    'round_start': s_round_start,
    'match_start': s_match_start,
    'victory': s_victory,
    'defeat': s_defeat,
    'startup': s_startup,
    'shield': s_shield,
    'gadget': s_gadget,
    'portal': s_portal,
    'shot_iron_ball': s_shot_cannon,
    'shot_goblin_bomber': s_shot_bomb,
    'shot_archer': s_shot_arrow,
    'shot_wizard': s_shot_magic,
    'shot_frost_golem': s_shot_frost,
    'shot_pyro_drake': s_shot_fire,
    'hit_explosion': s_hit_explosion,
    'hit_ground': s_hit_ground,
    'hit_magic': s_hit_magic,
    'hit_frost': s_hit_frost,
    'hit_fire': s_hit_fire,
    'hit_energy': s_hit_energy,
    'hit_arrow': s_hit_arrow,
    'crack_wood': s_crack_wood,
    'crack_stone': s_crack_stone,
    'crack_metal': s_crack_metal,
    'crew_down': s_crew_down,
    'engine_loop': s_engine_loop,
    'engine_rev': s_engine_rev,
}


# Recipes whose file name is just the function name without `s_`.
for _fn in list(globals()):
    if _fn.startswith(('s_aim_', 's_shot_', 's_hit_', 's_wall_', 's_crumble_', 's_crack_', 's_boat_')) or _fn in ('s_collapse', 's_drop', 's_crew_hurt', 's_splash', 's_plop'):
        if _fn not in {f.__name__ for f in RECIPES.values()}:
            RECIPES[_fn[2:]] = globals()[_fn]


# ------------------------------------------------------------- music
def s_victory_theme():
    """~10 s triumphant march for the victory screen (C major, 132 bpm)."""
    B = 60 / 132
    N = {'G3': 196, 'C4': 262, 'D4': 294, 'E4': 330, 'F4': 349, 'G4': 392, 'A4': 440, 'B4': 494,
         'C5': 523, 'D5': 587, 'E5': 659, 'F5': 698, 'G5': 784, 'A5': 880, 'B5': 988, 'C6': 1047, 'D6': 1175}
    intro = 1.0
    lead_parts, bell_parts = [], []
    # Pickup fanfare
    for f, st, d in [('G4', 0.0, 0.16), ('C5', 0.15, 0.16), ('E5', 0.30, 0.16), ('G5', 0.45, 0.55)]:
        lead_parts.append(at(brass(N[f], d, 3400, 0.01), st))
    melody = [
        # bar 1 (C)
        ('G4', 0, .5), ('C5', .5, .5), ('E5', 1, 1), ('G5', 2, 1.5), ('E5', 3.5, .5),
        # bar 2 (F)
        ('F5', 4, 1), ('A5', 5, 1), ('C6', 6, 1.5), ('A5', 7.5, .5),
        # bar 3 (G)
        ('B5', 8, 1), ('D6', 9, .5), ('B5', 9.5, .5), ('G5', 10, 1), ('D5', 11, 1),
        # bar 4 (C)
        ('E5', 12, .5), ('G5', 12.5, .5), ('C6', 13, 3.2),
    ]
    for f, b, d in melody:
        st = intro + b * B
        dur = d * B * 0.95
        lead_parts.append(at(brass(N[f], dur, 3200, 0.012), st))
        bell_parts.append(at(bell(N[f] * 2, min(dur, 0.6), 0.25), st))
    chords = [('C4', 'E4', 'G4'), ('F4', 'A4', 'C5'), ('G4', 'B4', 'D5'), ('C4', 'E4', 'G4')]
    bass_roots = [131, 175, 196, 131]
    pad_parts, bass_parts, drum_parts = [], [], []
    for bar, ch in enumerate(chords):
        st = intro + bar * 4 * B
        dur = 4 * B if bar < 3 else 4 * B + 2.4
        pad_parts.append(at(mix(*(brass(N[n], dur, 1400, 0.006) for n in ch)) * 0.32, st))
        for beat in range(4 if bar < 3 else 1):
            bass_parts.append(at(brass(bass_roots[bar] / 2 if beat % 2 else bass_roots[bar], B * 0.9, 900) * 0.55, st + beat * B))
        for beat in range(4 if bar < 3 else 0):
            t0 = st + beat * B
            if beat % 2 == 0:
                drum_parts.append(at(drum(110, 50, 0.5, 0.16, 0.1), t0))
            else:
                drum_parts.append(at(drum(220, 160, 0.3, 0.06, 0.9) * 0.7, t0))
    # Snare roll into the last bar + final hit
    roll_start = intro + 11 * B
    for i in range(8):
        drum_parts.append(at(drum(240, 180, 0.15, 0.04, 1.0) * (0.35 + i * 0.06), roll_start + i * B / 8))
    end = intro + 12 * B
    drum_parts.append(at(drum(90, 40, 1.4, 0.45, 0.3) * 1.2, end))
    crash = mix(at(cymbal(1.8, 0.6) * 0.35, 0.45), at(cymbal(2.6, 0.9) * 0.45, end))
    sparkle = at(mix(*[at(bell(f, 0.6, 0.3), i * 0.06) for i, f in enumerate([1568, 2093, 2637, 3136, 4186])]) * 0.25, end + 0.1)
    song = mix(mix(*lead_parts), mix(*bell_parts) * 0.18, mix(*pad_parts), mix(*bass_parts),
               mix(*drum_parts) * 0.75, crash, sparkle)
    return finish(reverb(song, 1.4, 0.22), STING)


def write_music(name, x, rate=22050):
    """Long tracks are written at a lower rate to keep the bundle small."""
    from scipy.signal import resample_poly
    y = resample_poly(np.asarray(x, dtype=float), rate, SR)
    path = os.path.join(OUT, name + '.wav')
    data = (np.clip(y, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(data.tobytes())
    print(f'{name:16s} {len(y) / rate:5.2f}s @ {rate} Hz')


MUSIC = {'victory_theme': s_victory_theme}

if __name__ == '__main__':
    names = sys.argv[1:] or list(RECIPES) + list(MUSIC)
    for name in names:
        # Own seed per sound: regenerating one gives the same file as regenerating all.
        RNG = np.random.default_rng(zlib.crc32(name.encode()))
        if name in MUSIC:
            write_music(name, MUSIC[name]())
        else:
            write(name, RECIPES[name]())

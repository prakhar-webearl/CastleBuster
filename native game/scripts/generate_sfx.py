#!/usr/bin/env python3
"""
Procedural sound-effect generator for Ironfort.

Every effect in assets/audio/*.wav (except menu_theme.mp3) is synthesised here
from scratch: no samples, no licences to track. Re-run after tweaking a recipe:

    python3 scripts/generate_sfx.py            # writes all sounds
    python3 scripts/generate_sfx.py shot_fire  # writes just the named ones

Output: mono, 44.1 kHz, 16-bit WAV, loudness-matched per group so nothing jumps
out of the mix (UI quiet, battle punchy, stingers in between).
"""
import os
import sys
import wave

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


def write(name, x):
    path = os.path.join(OUT, name + '.wav')
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(f'{name:16s} {len(x) / SR:5.2f}s')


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


def s_aim():
    d = 0.22
    creak = bp(noise(d), 300, 1400) * exp_env(d, 0.08, 0.02)
    creak *= 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 38 * T(d)))
    tense = sine(sweep(180, 330, d), d) * adsr(d, 0.03, 0.05, 0.6, 0.08) * 0.35
    return finish(mix(lp(creak, 2500) * 0.7, tense), UI - 2)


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
    return finish(reverb(mix(hits, horn * 0.6), 0.9, 0.22), STING)


def s_match_start():
    roll = mix(*[at(drum(120, 60, 0.35, 0.1, 0.4) * (0.5 + 0.1 * i), i * 0.09) for i in range(5)])
    boom = at(drum(90, 40, 1.0, 0.35, 0.3), 0.5)
    chord = at(mix(*(brass(f, 1.2, 2600, 0.008) * a for f, a in ((131, 1), (196, 0.9), (262, 0.8), (330, 0.6)))), 0.5)
    crash = at(cymbal(1.4, 0.45) * 0.35, 0.5)
    return finish(reverb(mix(roll, boom, chord * 0.55, crash), 1.2, 0.25), STING + 1)


def s_victory():
    seq = [(392, 0.0, 0.16), (523, 0.15, 0.16), (659, 0.30, 0.16), (784, 0.45, 1.3)]
    lead = mix(*[at(brass(f, d, 3400, 0.01), s) for f, s, d in seq])
    harm = at(mix(*(brass(f, 1.3, 2600, 0.008) for f in (262, 330, 392))) * 0.5, 0.45)
    drums = mix(drum(), at(drum(), 0.3), at(drum(100, 45, 0.9, 0.3), 0.45))
    crash = at(cymbal(1.8, 0.6) * 0.4, 0.45)
    sparkle = at(mix(*[at(bell(f, 0.5, 0.25), i * 0.05) for i, f in enumerate([1568, 2093, 2637, 3136])]) * 0.3, 0.5)
    return finish(reverb(mix(lead, harm, drums * 0.7, crash, sparkle), 1.3, 0.25), STING + 1)


def s_defeat():
    seq = [(392, 0.0, 0.32), (370, 0.32, 0.32), (349, 0.64, 0.32), (330, 0.96, 1.1)]
    parts = []
    for f, s, d in seq:
        tone = brass(f / 2, d, 1100, 0.0)
        wah = 0.65 + 0.35 * np.sin(2 * np.pi * 4.5 * T(d))
        parts.append(at(tone * wah, s))
    thud = at(drum(80, 40, 0.8, 0.3, 0.15) * 0.7, 0.96)
    return finish(reverb(mix(*parts, thud), 1.0, 0.22, 2500), STING)


def s_startup():
    boom = drum(70, 35, 1.2, 0.4, 0.2)
    rise = sweep_filter(noise(0.7), 300, 6000, 'band', 1.0, width=0.4) * adsr(0.7, 0.6, 0.0, 1.0, 0.1) * 0.25
    chord = at(mix(*(bell(f, 1.2, 0.7) for f in (523, 659, 784, 1047))), 0.6)
    return finish(reverb(mix(boom, rise, chord * 0.6), 1.2, 0.3), STING)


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
    return finish(mix(clicks, servo, clunk), BATTLE - 3)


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
    return finish(reverb(mix(body, crack * 0.6), 0.9, 0.2, 2500), BATTLE)


def s_shot_bomb():
    d = 0.9
    thoomp = thump(150, 60, 0.5, 0.1)
    tube = resonator(noise(0.5) * exp_env(0.5, 0.03), 240, 5) * 0.8
    fuse = at(crackle(0.55, 160, 0.002, 2500, 9000, 0.7) * 0.6 + hp(noise(0.55), 5000) * exp_env(0.55, 0.25) * 0.15, 0.12)
    return finish(reverb(mix(sat(thoomp + tube, 1.8), fuse), 0.6, 0.18), BATTLE - 1)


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


def s_shot_energy():
    d = 0.5
    zap = saw(sweep(1500, 160, d, 0.35), d)
    zap = sweep_filter(zap, 6000, 500, 'low', 0.5) * exp_env(d, 0.14, 0.001)
    sub = thump(110, 50, d, 0.09) * 0.8
    buzz = np.sign(sine(sweep(220, 90, d), d)) * exp_env(d, 0.08) * 0.15
    return finish(reverb(sat(mix(zap, sub, lp(buzz, 3000)), 1.6), 0.5, 0.18), BATTLE - 1)


def s_shot_throw():
    d = 0.5
    swing = sweep_filter(noise(d), 350, 1100, 'band', 1.0, width=0.5) * np.sin(np.pi * np.linspace(0, 1, int(SR * d))) ** 1.5
    swing2 = at(swing, 0.08) * 0.5
    grunt = thump(160, 110, 0.18, 0.05) * 0.4
    return finish(mix(swing, swing2, grunt), BATTLE - 3)


# --------------------------------------------------------------- impacts
def s_hit_explosion():
    d = 1.7
    crack = hp(noise(0.06), 1200) * exp_env(0.06, 0.008, 0.0005)
    boom = thump(80, 28, d, 0.35)
    blast = sweep_filter(noise(d), 6000, 150, 'low', 0.35) * exp_env(d, 0.35, 0.001)
    rumble = lp(noise(d), 180) * exp_env(d, 0.6, 0.02) * 2.0
    debris = at(crackle(1.2, 60, 0.006, 600, 4000, 0.6) * 0.6, 0.15)
    body = sat(boom * 1.3 + blast + rumble, 2.4)
    return finish(reverb(mix(body, crack * 0.7, debris), 1.1, 0.22, 2200), BATTLE + 1)


def s_hit_ground():
    d = 0.7
    thud = thump(85, 40, d, 0.12)
    dirt = lp(noise(d), 900) * exp_env(d, 0.12, 0.002)
    grit = at(crackle(0.5, 50, 0.003, 800, 4000, 0.5) * 0.5, 0.05)
    return finish(mix(sat(thud + dirt, 1.6), grit), BATTLE - 4)


def s_hit_magic():
    d = 1.1
    burst = sweep_filter(noise(d), 7000, 600, 'band', 0.5, width=0.5) * exp_env(d, 0.18, 0.001)
    boom = thump(110, 45, d, 0.18) * 0.9
    chord = mix(*[bell(f, d, 0.4, ((1, 1), (2, 0.3), (3, 0.15))) for f in (740, 932, 1109, 1480)]) * 0.25
    down = sine(sweep(1600, 300, 0.5), 0.5) * exp_env(0.5, 0.15) * 0.25
    return finish(reverb(mix(sat(mix(boom, burst), 1.6), chord, down), 1.0, 0.32), BATTLE)


def s_hit_frost():
    d = 1.1
    thud = thump(120, 60, 0.4, 0.08)
    shatter = mix(*[at(resonator(noise(0.08) * exp_env(0.08, 0.004), RNG.uniform(2200, 8000), 25), RNG.uniform(0, 0.35)) * RNG.uniform(0.4, 1) for _ in range(28)])
    glass = hp(noise(d), 3500) * exp_env(d, 0.12, 0.001) * 0.4
    tinkle = mix(*[at(bell(RNG.uniform(3000, 6000), 0.3, 0.08), RNG.uniform(0.15, 0.6)) * 0.15 for _ in range(8)])
    return finish(reverb(mix(thud, shatter * 0.8, glass, tinkle), 0.8, 0.22, 7000), BATTLE)


def s_hit_fire():
    d = 1.5
    boom = thump(75, 30, d, 0.3)
    blast = sweep_filter(noise(d), 4000, 300, 'low', 0.4) * exp_env(d, 0.3, 0.001)
    whoomp = sweep_filter(noise(d), 300, 1500, 'band', 0.4, width=0.6) * adsr(d, 0.04, 0.2, 0.3, 0.9) * 0.7
    sizzle = crackle(d, 110, 0.003, 1500, 8000, 0.8) * 0.7
    return finish(reverb(mix(sat(boom * 1.2 + blast + whoomp, 2.0), sizzle), 1.0, 0.2, 2500), BATTLE + 1)


def s_hit_energy():
    d = 1.0
    boom = thump(100, 40, d, 0.2)
    elec = noise(d) * (0.5 + 0.5 * np.sign(sine(sweep(110, 40, d), d)))
    elec = bp(elec, 800, 6000) * exp_env(d, 0.2, 0.001) * 0.7
    zap = saw(sweep(2400, 200, 0.3), 0.3) * exp_env(0.3, 0.08) * 0.4
    return finish(reverb(sat(mix(boom * 1.1, elec, lp(zap, 5000)), 1.8), 0.7, 0.2), BATTLE)


def s_hit_arrow():
    d = 0.35
    thunk = mix(*[resonator(noise(d) * exp_env(d, 0.006), f, 14) * a for f, a in ((190, 1), (430, 0.6), (900, 0.3))])
    knock = thump(240, 140, d, 0.03) * 0.6
    quiver = sine(sweep(130, 120, d), d) * exp_env(d, 0.1) * 0.3 * (1 + 0.5 * sine(28, d))
    return finish(mix(thunk, knock, quiver), BATTLE - 4)


# ------------------------------------------------------------ destruction
def s_crack_wood():
    d = 0.75
    snaps = mix(*[at(resonator(noise(0.06) * exp_env(0.06, 0.006), RNG.uniform(700, 2600), 6) * RNG.uniform(0.5, 1), s) for s in (0, 0.03, 0.07, 0.12, 0.2, 0.31)])
    splinter = crackle(d, 90, 0.004, 900, 5000, 0.5) * 0.8
    body = mix(*[resonator(noise(d) * exp_env(d, 0.02), f, 8) * 0.4 for f in (160, 340)])
    bed = bp(noise(d), 600, 3500) * exp_env(d, 0.12, 0.002) * 0.35
    groan = sine(sweep(210, 120, 0.5), 0.5) * exp_env(0.5, 0.15) * 0.25 * (1 + 0.6 * sine(31, 0.5))
    return finish(mix(snaps, splinter, body, bed, groan), BATTLE - 2)


def s_crack_stone():
    d = 1.1
    hitd = thump(110, 50, 0.4, 0.08) * 0.8
    rocks = mix(*[at(resonator(noise(0.05) * exp_env(0.05, 0.005), RNG.uniform(250, 1200), 5) * RNG.uniform(0.3, 1), RNG.uniform(0, 0.75) ** 1.4) for _ in range(30)])
    rubble = lp(noise(d), 1200) * exp_env(d, 0.3, 0.01) * 0.6
    dust = hp(noise(d), 3000) * exp_env(d, 0.2, 0.02) * 0.1
    return finish(mix(hitd, rocks * 0.8, rubble, dust), BATTLE - 2)


def s_crack_metal():
    d = 1.4
    clang = bell(310, d, 0.45, ((1, 1), (2.43, 0.7), (3.97, 0.5), (6.1, 0.3), (8.7, 0.2)))
    scrape = bp(noise(d), 1500, 5000) * exp_env(d, 0.25, 0.03) * (0.6 + 0.4 * sine(23, d)) * 0.4
    bend = sine(sweep(520, 380, d), d) * exp_env(d, 0.3) * 0.2
    thud = thump(130, 60, 0.3, 0.06) * 0.6
    return finish(reverb(mix(clang, scrape, bend, thud), 0.7, 0.2), BATTLE - 2)


def s_crew_down():
    d = 1.0
    whistle = sine(sweep(1400, 220, 0.6, 0.7), 0.6) * adsr(0.6, 0.02, 0.1, 0.7, 0.15) * 0.4
    thud = at(mix(thump(140, 60, 0.4, 0.08), lp(noise(0.4), 700) * exp_env(0.4, 0.05) * 0.6), 0.55)
    stars = at(mix(*[at(bell(f, 0.4, 0.2), i * 0.08) for i, f in enumerate([2093, 1760, 2093])]) * 0.25, 0.65)
    return finish(reverb(mix(whistle, thud, stars), 0.6, 0.2), BATTLE - 3)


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
    sig = sig[n:2 * n]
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
    return finish(mix(cough, sig), BATTLE - 3)


RECIPES = {
    'tap': s_tap,
    'select': s_select,
    'back': s_back,
    'aim': s_aim,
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
    'shot_cannon': s_shot_cannon,
    'shot_bomb': s_shot_bomb,
    'shot_arrow': s_shot_arrow,
    'shot_magic': s_shot_magic,
    'shot_frost': s_shot_frost,
    'shot_fire': s_shot_fire,
    'shot_energy': s_shot_energy,
    'shot_throw': s_shot_throw,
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
        if name in MUSIC:
            write_music(name, MUSIC[name]())
        else:
            write(name, RECIPES[name]())

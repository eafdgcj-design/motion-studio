#!/usr/bin/env python3
"""
يولّد كل أصول الصوت الأصلية لـ motion-studio محليًا بالسينثيسايزر:
مؤثرات حركة (public/audio/*.wav) + مكتبة موسيقى جاهزة (public/audio/music/*.mp3).
كل حاجة مولّدة هنا من الصفر — مفيش عيّنات خارجية ولا حقوق نشر.

الاستخدام: python3 scripts/generate-audio.py   (بيحتاج numpy + ffmpeg)
"""
import json
import math
import os
import struct
import subprocess
import sys
import wave

import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO_DIR = os.path.join(ROOT, "public", "audio")
MUSIC_DIR = os.path.join(AUDIO_DIR, "music")
rng = np.random.default_rng(20261215)


def write_wav(path, stereo):
    """stereo: float array shape (n, 2) in [-1, 1]."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = np.clip(stereo, -1, 1)
    pcm = (pcm * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def normalize(x, peak_db=-3.0):
    peak = np.max(np.abs(x)) or 1.0
    return x * (10 ** (peak_db / 20) / peak)


def env_exp(n, attack=0.005, decay_tau=0.15):
    t = np.arange(n) / SR
    a = np.minimum(1.0, t / max(attack, 1e-4))
    return a * np.exp(-t / decay_tau)


def tone(freq, dur, harmonics=(1.0,), decay_tau=0.2, attack=0.005, glide_to=None):
    n = int(dur * SR)
    t = np.arange(n) / SR
    if glide_to:
        f = freq * (glide_to / freq) ** (t / dur)
        phase = 2 * np.pi * np.cumsum(f) / SR
    else:
        phase = 2 * np.pi * freq * t
    out = np.zeros(n)
    for i, amp in enumerate(harmonics, start=1):
        out += amp * np.sin(phase * i)
    return out * env_exp(n, attack, decay_tau)


def noise(dur):
    return rng.standard_normal(int(dur * SR))


def bandpass(x, lo, hi):
    """FFT bandpass with soft edges."""
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    gain = np.ones_like(freqs)
    gain[freqs < lo] *= (freqs[freqs < lo] / lo) ** 2
    gain[freqs > hi] *= (hi / freqs[freqs > hi]) ** 2
    return np.fft.irfft(spec * gain, len(x))


def stereo(mono, pan=0.0):
    left = mono * math.sqrt((1 - pan) / 2) * math.sqrt(2)
    right = mono * math.sqrt((1 + pan) / 2) * math.sqrt(2)
    return np.column_stack([left, right])


def add(buf, sig, at_sec, gain=1.0, pan=0.0):
    start = int(at_sec * SR)
    if start >= len(buf):
        return
    seg = stereo(sig, pan) * gain if sig.ndim == 1 else sig * gain
    end = min(len(buf), start + len(seg))
    buf[start:end] += seg[: end - start]


def reverb(x, wet=0.18, decay=1.1):
    """Stereo convolution reverb with an exponential-noise IR."""
    ir_len = int(decay * SR)
    t = np.arange(ir_len) / SR
    out = np.zeros_like(x)
    for ch in range(2):
        ir = rng.standard_normal(ir_len) * np.exp(-t * 4.5 / decay)
        ir[: int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))
        wet_sig = np.fft.irfft(np.fft.rfft(x[:, ch], len(x) + ir_len) * np.fft.rfft(ir, len(x) + ir_len))
        out[:, ch] = x[:, ch] + wet * wet_sig[: len(x)] / (np.max(np.abs(wet_sig)) or 1) * (np.max(np.abs(x)) or 1)
    return out


# ---------------------------------------------------------------- SFX ----

def sfx_whoosh():
    dur = 0.55
    n = int(dur * SR)
    # Noise through a bandpass whose centre sweeps up then down (STFT-ish blocks).
    x = noise(dur)
    out = np.zeros(n)
    block = 1024
    for start in range(0, n, block):
        frac = start / n
        centre = 400 + 2600 * math.sin(math.pi * frac)
        seg = x[start : start + block]
        out[start : start + block] = bandpass(seg, centre * 0.55, centre * 1.9)
    t = np.arange(n) / SR
    out *= np.sin(math.pi * t / dur) ** 1.5
    return normalize(stereo(out), -4)


def sfx_pop():
    body = tone(720, 0.16, harmonics=(1.0, 0.35), decay_tau=0.045, glide_to=190)
    click = bandpass(noise(0.02), 1500, 9000) * env_exp(int(0.02 * SR), 0.001, 0.006)
    out = np.zeros(int(0.18 * SR))
    out[: len(body)] += body
    out[: len(click)] += click * 0.6
    return normalize(stereo(out), -3.5)


def sfx_riser():
    dur = 0.85
    sweep = tone(280, dur, harmonics=(1.0, 0.5, 0.25), decay_tau=10, attack=dur * 0.9, glide_to=1250)
    hiss = bandpass(noise(dur), 2500, 11000)
    t = np.arange(len(sweep)) / SR
    hiss *= (t / dur) ** 2.2
    out = sweep * (0.25 + 0.75 * (t / dur) ** 1.6) + hiss * 0.35
    out[int(-0.01 * SR) :] *= np.linspace(1, 0, int(0.01 * SR))
    return normalize(stereo(out), -5)


def sfx_impact():
    body = tone(96, 0.55, harmonics=(1.0, 0.4, 0.12), decay_tau=0.16, glide_to=44)
    thump = bandpass(noise(0.12), 60, 500) * env_exp(int(0.12 * SR), 0.002, 0.04)
    out = np.zeros(int(0.6 * SR))
    out[: len(body)] += body
    out[: len(thump)] += thump * 0.8
    return normalize(stereo(out), -3)


def sfx_shimmer():
    dur = 0.95
    out = np.zeros(int(dur * SR))
    for i, freq in enumerate([2093, 2637, 3136, 4186, 5274]):
        seg = tone(freq, dur - i * 0.07, harmonics=(1.0, 0.3), decay_tau=0.3)
        start = int(i * 0.07 * SR)
        out[start : start + len(seg)] += seg * (0.5 - i * 0.06)
    sparkle = bandpass(noise(dur), 6000, 15000) * np.linspace(0, 1, len(out)) ** 2 * np.linspace(1, 0, len(out))
    out += sparkle * 0.12
    return normalize(reverb(stereo(out), wet=0.25, decay=0.9), -5)


def sfx_chime():
    out = np.zeros(int(1.1 * SR))
    for at, freq in [(0.0, 1318.5), (0.14, 1975.5)]:
        seg = tone(freq, 1.0, harmonics=(1.0, 0.45, 0.18, 0.06), decay_tau=0.42)
        start = int(at * SR)
        end = min(len(out), start + len(seg))
        out[start:end] += seg[: end - start] * 0.7
    return normalize(reverb(stereo(out), wet=0.2, decay=1.0), -4.5)


def sfx_pencil():
    dur = 0.55
    x = bandpass(noise(dur), 1800, 7500)
    t = np.arange(len(x)) / SR
    # Scratchy amplitude: fast random gating + overall swell.
    gate = np.convolve(rng.random(len(x)), np.ones(180) / 180, mode="same")
    x *= (0.35 + gate) * np.sin(math.pi * t / dur)
    return normalize(stereo(x), -6)


def sfx_tick():
    seg = tone(2100, 0.045, harmonics=(1.0, 0.2), decay_tau=0.012)
    return normalize(stereo(seg), -7)


def sfx_pin():
    # Map pin drop: quick descending blip + soft thud.
    blip = tone(980, 0.14, decay_tau=0.05, glide_to=520)
    out = np.zeros(int(0.3 * SR))
    out[: len(blip)] += blip * 0.8
    thud = tone(150, 0.18, decay_tau=0.06, glide_to=80)
    start = int(0.09 * SR)
    out[start : start + len(thud)] += thud * 0.7
    return normalize(stereo(out), -4)


def _swept_noise(dur, centre_fn, lo_ratio=0.55, hi_ratio=1.9):
    """Stereo noise through a bandpass whose centre follows centre_fn(frac).

    Independent noise per channel for width; Hann overlap-add blocks so the
    moving filter has no block-boundary clicks. Returns (n, 2), unnormalized.
    """
    n = int(dur * SR)
    block, hop = 2048, 512
    window = np.hanning(block)
    out = np.zeros((n, 2))
    wsum = np.zeros(n)
    sources = [noise(dur + block / SR), noise(dur + block / SR)]
    for start in range(0, n, hop):
        centre = centre_fn(min(1.0, (start + block / 2) / n))
        seg_len = min(block, n - start)
        for ch in range(2):
            seg = bandpass(sources[ch][start : start + block], centre * lo_ratio, centre * hi_ratio)
            out[start : start + seg_len, ch] += seg[:seg_len] * window[:seg_len]
        wsum[start : start + seg_len] += window[:seg_len]
    out /= np.maximum(wsum, 0.25)[:, None]
    return out


def _pan_sweep(x, pan_from, pan_to):
    """Move a stereo signal across the field over its duration."""
    pan = np.linspace(pan_from, pan_to, len(x))
    x = x.copy()
    x[:, 0] *= np.sqrt(1 - pan)
    x[:, 1] *= np.sqrt(1 + pan)
    return x


def _fade_edges(x, fade_in=0.008, fade_out=0.03):
    x = x.copy()
    n_in, n_out = int(fade_in * SR), int(fade_out * SR)
    if n_in:
        x[:n_in] *= np.linspace(0, 1, n_in).reshape(-1, *([1] * (x.ndim - 1)))
    if n_out:
        x[-n_out:] *= np.linspace(1, 0, n_out).reshape(-1, *([1] * (x.ndim - 1)))
    return x


def sfx_sweep():
    # Light airy rise, glassy: narrow band sweeping up + a faint sine glide.
    dur = 0.7
    n = int(dur * SR)
    t = np.arange(n) / SR
    frac = t / dur
    air = _swept_noise(dur, lambda f: 900 * (6500 / 900) ** f, lo_ratio=0.62, hi_ratio=1.65)
    air *= ((frac**1.25) * np.minimum(1, (1 - frac) / 0.28))[:, None]
    glass = tone(1900, dur, harmonics=(1.0, 0.28, 0.1), decay_tau=10, attack=dur * 0.75, glide_to=3800)
    glass *= np.minimum(1, (1 - frac) / 0.3)
    sparkle = bandpass(noise(dur), 7000, 14500) * frac**2 * np.minimum(1, (1 - frac) / 0.25)
    out = air * 0.9 + stereo(glass) * 0.16 + stereo(sparkle) * 0.22
    return normalize(_fade_edges(_pan_sweep(out, -0.35, 0.35)), -5.5)


def sfx_whoosh_soft():
    # Gentle whoosh: low, wide band, slow swell, a hint of low body.
    dur = 0.6
    n = int(dur * SR)
    frac = np.arange(n) / n
    air = _swept_noise(
        dur, lambda f: 480 + 1350 * math.sin(math.pi * f) ** 1.3, lo_ratio=0.5, hi_ratio=1.7
    )
    air *= (np.sin(math.pi * frac) ** 2)[:, None]
    body = bandpass(noise(dur), 140, 620) * np.sin(math.pi * frac) ** 1.5
    out = air + stereo(body) * 0.35
    return normalize(_fade_edges(_pan_sweep(out, -0.25, 0.25), fade_out=0.05), -6.5)


def sfx_whoosh_fast():
    # Fast whoosh: quick rise to a bright peak, snappy decay, wide pan move.
    dur = 0.35
    n = int(dur * SR)
    frac = np.arange(n) / n
    air = _swept_noise(
        dur,
        lambda f: 700 * (4200 / 700) ** math.sin(math.pi * min(1.0, f / 0.9)) ** 0.8,
        lo_ratio=0.58,
        hi_ratio=1.8,
    )
    air *= (np.sin(math.pi * frac**0.85) ** 1.4)[:, None]
    onset = bandpass(noise(0.06), 3000, 10500) * env_exp(int(0.06 * SR), 0.001, 0.018)
    out = air
    add(out, onset, 0.0, gain=0.3, pan=-0.4)
    return normalize(_fade_edges(_pan_sweep(out, -0.5, 0.5), fade_in=0.004, fade_out=0.025), -4.5)


def sfx_whoosh_deep():
    # Deep whoosh: low sweeping band over a sub body that swells and settles.
    dur = 0.7
    n = int(dur * SR)
    frac = np.arange(n) / n
    swell = np.sin(math.pi * frac) ** 1.5
    air = _swept_noise(
        dur, lambda f: 230 + 680 * math.sin(math.pi * f), lo_ratio=0.45, hi_ratio=2.2
    )
    air *= swell[:, None]
    sub = tone(112, dur, harmonics=(1.0, 0.5, 0.18), decay_tau=10, attack=dur * 0.45, glide_to=60)
    sub *= np.minimum(1, (1 - frac) / 0.35)
    rumble = bandpass(noise(dur), 55, 430) * swell
    out = air * 0.85 + stereo(sub) * 0.55 + stereo(rumble) * 0.5
    return normalize(_fade_edges(_pan_sweep(out, -0.2, 0.2), fade_out=0.05), -4.5)


def sfx_shuffle():
    # Card/cell shuffle: staggered soft pops + paper clicks moving L->R,
    # last card settles with a tiny thud.
    dur = 0.6
    out = np.zeros((int(dur * SR), 2))
    cards = [
        # at, pop freq, gain, pan
        (0.00, 880, 0.75, -0.45),
        (0.09, 740, 0.65, -0.22),
        (0.17, 960, 0.8, 0.05),
        (0.28, 680, 0.62, 0.38),
        (0.37, 820, 0.72, 0.18),
        (0.48, 600, 0.95, -0.05),
    ]
    for at, freq, gain, pan in cards:
        pop = tone(freq, 0.11, harmonics=(1.0, 0.3), decay_tau=0.032, glide_to=freq * 0.36)
        add(out, pop, at, gain=gain, pan=pan)
        click = bandpass(noise(0.025), 1800, 8500) * env_exp(int(0.025 * SR), 0.0008, 0.007)
        add(out, click, at, gain=gain * 0.4, pan=pan)
        rustle = bandpass(noise(0.075), 1300, 6200)
        rustle *= np.sin(math.pi * np.arange(len(rustle)) / len(rustle)) ** 1.5
        add(out, rustle, at + 0.012, gain=gain * 0.16, pan=pan)
    thud = tone(165, 0.12, harmonics=(1.0, 0.35), decay_tau=0.045, glide_to=92)
    add(out, thud, 0.48, gain=0.5, pan=-0.05)
    return normalize(_fade_edges(out, fade_in=0.003, fade_out=0.04), -5.5)


def sfx_cut_hit():
    # Hard cut hit (kinetic): instant transient, short pitched body, sub knock.
    dur = 0.35
    out = np.zeros((int(dur * SR), 2))
    transient = bandpass(noise(0.05), 1300, 12500) * env_exp(int(0.05 * SR), 0.0005, 0.011)
    add(out, transient, 0.0, gain=0.9)
    snap = tone(1250, 0.06, harmonics=(1.0, 0.4), decay_tau=0.016, glide_to=680)
    add(out, snap, 0.0, gain=0.38)
    body = tone(185, 0.3, harmonics=(1.0, 0.6, 0.25), decay_tau=0.065, glide_to=72)
    add(out, body, 0.0, gain=0.95)
    sub = tone(96, 0.32, harmonics=(1.0, 0.3), decay_tau=0.085, glide_to=50)
    add(out, sub, 0.0, gain=0.7)
    tail = bandpass(noise(0.14), 420, 3200) * env_exp(int(0.14 * SR), 0.001, 0.04)
    add(out, tail, 0.0, gain=0.3)
    return normalize(_fade_edges(out, fade_in=0.0008, fade_out=0.03), -4.0)


SFX = {
    "whoosh": sfx_whoosh,
    "pop": sfx_pop,
    "riser": sfx_riser,
    "impact": sfx_impact,
    "shimmer": sfx_shimmer,
    "chime": sfx_chime,
    "pencil": sfx_pencil,
    "tick": sfx_tick,
    "pin": sfx_pin,
    "sweep": sfx_sweep,
    "whoosh-soft": sfx_whoosh_soft,
    "whoosh-fast": sfx_whoosh_fast,
    "whoosh-deep": sfx_whoosh_deep,
    "shuffle": sfx_shuffle,
    "cut-hit": sfx_cut_hit,
}

# -------------------------------------------------------------- Music ----

def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def kick(dur=0.24):
    return tone(130, dur, decay_tau=0.07, glide_to=46)


def hat(open_=False):
    dur = 0.22 if open_ else 0.05
    x = bandpass(noise(dur), 7000, 16000)
    return x * env_exp(len(x), 0.001, 0.09 if open_ else 0.018)


def snare():
    x = bandpass(noise(0.16), 1400, 8000) * env_exp(int(0.16 * SR), 0.001, 0.05)
    body = tone(190, 0.1, decay_tau=0.035)
    x[: len(body)] += body * 0.5
    return x


def pluck(freq, dur=0.5):
    return tone(freq, dur, harmonics=(1.0, 0.55, 0.28, 0.12), decay_tau=0.16)


def keys(freq, dur=1.2):
    return tone(freq, dur, harmonics=(1.0, 0.35, 0.1), decay_tau=0.55, attack=0.01)


def pad(freq, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.sin(2 * np.pi * freq * t) + 0.6 * np.sin(2 * np.pi * freq * 1.003 * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t)
    swell = np.minimum(1, t / (dur * 0.3)) * np.minimum(1, (dur - t) / (dur * 0.3))
    return out * swell * 0.33


def bass(freq, dur=0.45):
    return tone(freq, dur, harmonics=(1.0, 0.45, 0.15), decay_tau=0.22)


def bell(freq, dur=1.4):
    return tone(freq, dur, harmonics=(1.0, 0.4, 0.22, 0.08), decay_tau=0.6)


def compose(spec):
    """spec: bpm, bars, progression (list of chord midi lists, root first), style flags."""
    bpm = spec["bpm"]
    beat = 60 / bpm
    bar = beat * 4
    total = bar * spec["bars"]
    buf = np.zeros((int(total * SR), 2))
    chords = spec["progression"]
    for bar_i in range(spec["bars"]):
        chord = chords[bar_i % len(chords)]
        root, tones = chord[0], chord[1:]
        t0 = bar_i * bar
        # Pad
        if spec.get("pad", 0):
            for i, m in enumerate(tones):
                add(buf, pad(midi(m), bar * 1.02), t0, gain=spec["pad"], pan=-0.4 + 0.4 * i)
        # Bass pattern
        for step in spec.get("bass_steps", [0, 2]):
            add(buf, bass(midi(root - 12), beat * 0.95), t0 + step * beat, gain=spec.get("bass_gain", 0.5))
        # Arpeggio
        arp = spec.get("arp")
        if arp:
            steps = arp["steps"]
            for s in range(steps):
                m = tones[arp["pattern"][s % len(arp["pattern"])] % len(tones)] + arp.get("octave", 12)
                add(buf, pluck(midi(m), beat), t0 + s * (bar / steps),
                    gain=arp["gain"], pan=-0.5 + (s % 4) * 0.33)
        # Keys stabs
        for step in spec.get("keys_steps", []):
            for i, m in enumerate(tones):
                add(buf, keys(midi(m), beat * 1.6), t0 + step * beat, gain=spec.get("keys_gain", 0.16), pan=-0.3 + 0.3 * i)
        # Melody motif (scale degrees into chord tones + octave)
        melody = spec.get("melody")
        if melody:
            for step, deg in melody[bar_i % len(melody)]:
                m = tones[deg % len(tones)] + 12 * (1 + deg // len(tones))
                add(buf, bell(midi(m), beat * 2.2), t0 + step * beat, gain=spec.get("melody_gain", 0.22), pan=0.15)
        # Drums
        drums = spec.get("drums")
        if drums:
            for step in drums.get("kick", []):
                add(buf, kick(), t0 + step * beat, gain=drums.get("kick_gain", 0.85))
            for step in drums.get("snare", []):
                add(buf, snare(), t0 + step * beat, gain=drums.get("snare_gain", 0.4))
            hat_steps = drums.get("hat_steps", 8)
            for s in range(hat_steps):
                add(buf, hat(open_=(s == hat_steps - 1 and drums.get("open_hat", False))),
                    t0 + s * (bar / hat_steps) + drums.get("hat_swing", 0) * beat,
                    gain=drums.get("hat_gain", 0.16) * (1.0 if s % 2 == 0 else 0.65),
                    pan=0.25 if s % 2 else -0.25)
    if spec.get("vinyl"):
        crackle = bandpass(noise(total), 3000, 12000)
        crackle *= (rng.random(len(crackle)) > 0.9985).astype(float)
        crackle = np.convolve(crackle, np.ones(24) / 24, mode="same")
        buf += stereo(crackle) * 0.5
        buf += stereo(bandpass(noise(total), 200, 4000)) * 0.006
    buf = reverb(buf, wet=spec.get("reverb", 0.16), decay=1.2)
    # Make it loop: fold the reverb tail past the end back to the start is
    # unnecessary (buffer is exact length); instead crossfade the last 30ms
    # into the first 30ms so the seam is inaudible.
    fade = int(0.03 * SR)
    ramp = np.linspace(0, 1, fade)[:, None]
    buf[:fade] = buf[:fade] * ramp + buf[-fade:] * (1 - ramp)
    buf[-fade:] *= ramp[::-1] * 0 + (1 - ramp) + ramp  # keep tail level
    # Soft clip + peak normalize.
    buf = np.tanh(buf * 1.15)
    return normalize(buf, -1.6)


# Chord voicings (midi): root + tones
C = [48, 60, 64, 67]
G = [43, 59, 62, 67]
Am = [45, 57, 60, 64]
F = [41, 53, 57, 60]
Fmaj7 = [41, 53, 57, 60, 64]
Em7 = [40, 52, 55, 59, 62]
Dm7 = [38, 50, 53, 57, 60]
Cmaj7 = [48, 55, 59, 64]
D = [38, 54, 57, 62]
Em = [40, 52, 55, 59]
Dm = [38, 50, 53, 57]
Bb = [46, 58, 62, 65]
Abmaj7 = [44, 56, 60, 63, 67]
Eb = [39, 51, 55, 58]

TRACKS = {
    "upbeat-corporate": dict(
        bpm=112, bars=8, progression=[C, G, Am, F], pad=0.10,
        bass_steps=[0, 1, 2, 3], bass_gain=0.42,
        arp=dict(steps=8, pattern=[0, 1, 2, 1], gain=0.20),
        keys_steps=[0, 2.5], keys_gain=0.13,
        drums=dict(kick=[0, 2], snare=[1, 3], hat_steps=8, hat_gain=0.13),
        reverb=0.14,
    ),
    "energetic-pop": dict(
        bpm=128, bars=8, progression=[Am, F, C, G], pad=0.07,
        bass_steps=[0, 0.5, 1.5, 2, 2.5, 3.5], bass_gain=0.5,
        arp=dict(steps=16, pattern=[0, 2, 1, 2], gain=0.15),
        melody=[[(0, 2), (1, 3), (2, 4), (3, 3)], [(0, 4), (1.5, 3), (2, 2), (3, 1)],
                [(0, 2), (1, 3), (2, 5), (3, 4)], [(0, 4), (2, 3), (3, 2)]],
        melody_gain=0.2,
        drums=dict(kick=[0, 1, 2, 3], snare=[1, 3], hat_steps=16, hat_gain=0.11, open_hat=True),
        reverb=0.12,
    ),
    "chill-lofi": dict(
        bpm=76, bars=4, progression=[Fmaj7, Em7, Dm7, Cmaj7], pad=0.13,
        bass_steps=[0, 2.5], bass_gain=0.4,
        keys_steps=[0, 1.5, 3], keys_gain=0.2,
        melody=[[(0, 4), (2, 3)], [(1, 2), (3, 1)], [(0, 3), (2.5, 2)], [(1, 4), (3, 3)]],
        melody_gain=0.16,
        drums=dict(kick=[0, 2.5], snare=[1, 3], snare_gain=0.26, hat_steps=8, hat_gain=0.08, hat_swing=0.06),
        vinyl=True, reverb=0.2,
    ),
    "minimal-glass": dict(
        bpm=92, bars=8, progression=[Abmaj7, Fmaj7, Eb, Cmaj7], pad=0.16,
        bass_steps=[0], bass_gain=0.34,
        arp=dict(steps=4, pattern=[2, 4, 3, 4], gain=0.1, octave=24),
        melody=[[(0, 4)], [(2, 3)], [(0, 5), (3, 4)], [(2, 2)]],
        melody_gain=0.24,
        drums=dict(kick=[0, 2], kick_gain=0.4, hat_steps=4, hat_gain=0.05),
        reverb=0.3,
    ),
    "warm-story": dict(
        bpm=84, bars=8, progression=[G, D, Em, C], pad=0.1,
        bass_steps=[0, 2], bass_gain=0.4,
        arp=dict(steps=8, pattern=[0, 1, 2, 3, 2, 1], gain=0.17),
        keys_steps=[0], keys_gain=0.15,
        melody=[[(0, 2), (2, 3)], [(0, 4), (2, 2)], [(0, 3), (2, 4)], [(0, 2), (3, 1)]],
        melody_gain=0.18,
        drums=dict(kick=[0, 2], kick_gain=0.5, snare=[1, 3], snare_gain=0.18, hat_steps=8, hat_gain=0.07),
        reverb=0.22,
    ),
    "documentary-pulse": dict(
        bpm=100, bars=8, progression=[Dm, Bb, F, Am], pad=0.12,
        bass_steps=[0, 0.75, 1.5, 2, 2.75, 3.5], bass_gain=0.46,
        arp=dict(steps=8, pattern=[0, 0, 1, 0, 2, 0, 1, 0], gain=0.13),
        keys_steps=[0, 2], keys_gain=0.11,
        drums=dict(kick=[0, 1.5, 2, 3.5], kick_gain=0.7, snare=[1, 3], snare_gain=0.3, hat_steps=16, hat_gain=0.08),
        reverb=0.16,
    ),
}


def measure_lufs(path):
    out = subprocess.run(
        ["ffmpeg", "-i", path, "-af", "loudnorm=print_format=json", "-f", "null", "-"],
        capture_output=True, text=True,
    ).stderr
    start = out.rfind("{")
    return json.loads(out[start : out.rfind("}") + 1])


def main():
    os.makedirs(MUSIC_DIR, exist_ok=True)
    for name, fn in SFX.items():
        path = os.path.join(AUDIO_DIR, f"{name}.wav")
        write_wav(path, fn())
        print(f"sfx  {name}.wav  {os.path.getsize(path) // 1024}KB")
    for name, spec in TRACKS.items():
        buf = compose(spec)
        wav_path = os.path.join(MUSIC_DIR, f"{name}.wav")
        mp3_path = os.path.join(MUSIC_DIR, f"{name}.mp3")
        write_wav(wav_path, buf)
        # Two-pass loudness: normalize the loop to about -14.5 LUFS integrated
        # so the default music volume sounds alive without clipping.
        stats = measure_lufs(wav_path)
        gain_db = -14.5 - float(stats["input_i"])
        peak_after = float(stats["input_tp"]) + gain_db
        if peak_after > -1.2:
            gain_db -= peak_after + 1.2
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", wav_path,
             "-af", f"volume={gain_db:.2f}dB", "-codec:a", "libmp3lame", "-b:a", "160k", mp3_path],
            check=True,
        )
        os.remove(wav_path)
        final = measure_lufs(mp3_path)
        print(f"music {name}.mp3  {len(buf) / SR:.1f}s  {os.path.getsize(mp3_path) // 1024}KB  "
              f"{float(final['input_i']):.1f} LUFS  peak {float(final['input_tp']):.1f} dBTP")


if __name__ == "__main__":
    sys.exit(main())

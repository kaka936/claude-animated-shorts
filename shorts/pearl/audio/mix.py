# Sound for "The Pearl and the Oil": the user's ElevenLabs voice (gain only, never regenerated) + an original score
# (Gulf colour: hijaz-flavoured oud-like plucks over a frame-drum + hand-clap pattern; a Japanese-scale music-box
# section for Mikimoto; a hollow pad for the crash; brass + drums for the gusher) + synthesized SFX timed to the picture
# (story.ts frames). Uses the bridge template's DSP / SFX / instrument modules. Writes mix.wav (48 kHz, 24-bit stereo,
# exactly 59.400 s), stems and cues.md. Mix standard: music +3 dB, SFX -6 dB relative to their reference beds; master
# -15 LUFS integrated, true peak <= -1 dBTP.
import os
import sys
import subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "templates", "audio"))
from dsp import (SR, ns, tt, dbg, rng, lp, hp, bp, st, pan, place, fades, colored, smooth_noise, write_wav, read_wav,
                 integrated, true_peak, make_ir, convolve_st, widen)
import sfx_gen as G
import instruments as I

FPS = 30
TOTAL = 1782
DUR = TOTAL / FPS
N = ns(DUR)
fr = lambda f: f / FPS
VOICE = os.path.join(HERE, "..", "..", "..", "voice.mp3")
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

# shot spans (frames) mirrored from story.ts
SHOTS = {1: (0, 98), 2: (98, 244), 3: (244, 403), 4: (403, 482), 5: (482, 694), 6: (694, 854), 7: (854, 1066), 8: (1066, 1192),
         9: (1192, 1350), 10: (1350, 1525), 11: (1525, 1673), 12: (1673, TOTAL)}
span = lambda a, b: (fr(SHOTS[a][0]), fr(SHOTS[b][1]))


def addm(*xs):
    """sum mono/stereo signals of different lengths"""
    xs = [st(x) for x in xs]
    n = max(x.shape[1] for x in xs)
    out = np.zeros((2, n))
    for x in xs:
        out[:, : x.shape[1]] += x
    return out


def env_span(t0, t1, fin=0.25, fout=0.25):
    e = np.zeros(N)
    a, b = ns(t0), ns(t1)
    e[a:b] = 1.0
    if fin:
        k = ns(fin); e[a:a + k] *= np.linspace(0, 1, min(k, b - a))[: len(e[a:a + k])]
    if fout:
        k = ns(fout); e[max(a, b - k):b] *= np.linspace(1, 0, len(e[max(a, b - k):b]))
    return e


def voice():
    wav = os.path.join(OUT, "voice48.wav")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", VOICE, "-ar", str(SR), "-ac", "2", wav], check=True)
    x, _ = read_wav(wav)
    v = np.zeros((2, N)); n = min(N, x.shape[1]); v[:, :n] = x[:, :n]
    return v


# ---------------------------------------------------------------- SFX
CUES = []


def cue(buf, x, t, gain, desc):
    place(buf, x, t, gain); CUES.append((t, desc))


def sfx():
    r = rng(7)
    b = np.zeros((2, N))
    # beds: sea + wind at the dhow and on the shore, muffled water under the surface, Japanese bay, desert wind
    sea = addm(G.water_bed(DUR, r, close=0.35) * 0.55, G.breeze(DUR, r, 0.5))[:, :N]
    sea_env = env_span(*span(1, 2)) + env_span(*span(4, 5)) + env_span(fr(1066), fr(1419)) * 0.7
    b += sea * sea_env[None, :]
    under = addm(lp(colored(N, r, 1.6), 380, 2) * 1.4, G.bubbles(DUR, r, 16, 200, 1200, (0.01, 0.04)) * 0.9)[:, :N]
    b += 0.7 * under * env_span(*span(3, 3), 0.05, 0.1)[None, :]
    bay = addm(G.water_bed(DUR, r, close=0.2) * 0.45, G.breeze(DUR, r, 0.35), G.bird_chirps(DUR, r, 0.35) * 0.5)[:, :N]
    b += bay * env_span(*span(6, 7))[None, :]
    desert = G.breeze(DUR, r, 1.0, gust=0.3, bright=700)
    b += desert * (env_span(fr(1419), fr(TOTAL)))[None, :]
    # transitions
    cue(b, I.cymbal(0.5, r, 1.6), fr(98) - 0.02, 0.5, "white flash: soft cymbal swell")
    cue(b, G.whoosh(0.7, r, 0.35), fr(98) - 0.35, 0.8, "whoosh into the aerial")
    cue(b, G.splash_big(r), fr(240), 0.55, "camera plunges under the surface")
    cue(b, G.bubbles(1.4, r, 400, 300, 2500, env=np.exp(-tt(1.4) / 0.4)), fr(244), 0.9, "bubble cloud")
    for f0, d in [(295, "stone clunks on the rope"), ]:
        cue(b, I.timpani(70, 0.5, r, 0.6), fr(f0), 0.45, d)
    cue(b, G.bubbles(0.8, r, 200, 500, 2000, env=np.exp(-tt(0.8) / 0.25)), fr(313), 0.8, "breath held: last bubbles")
    cue(b, G.whoosh(1.0, r, 0.5, 200, 1200), fr(368) - 0.5, 0.7, "diver kicks up")
    cue(b, G.splash_big(r)[: ns(1.2)] * 0.6, fr(403), 0.45, "surfaces next to the dhow")
    # glints (pearl sparkles)
    for f0, note in [(30, 88), (62, 93), (424, 91), (452, 96), (580, 93), (1505, 84)]:
        g1 = I.glock(I.m2f(note), 0.6, r, 1.4); g2 = I.glock(I.m2f(note + 7), 0.4, r, 1.4)
        cue(b, g1[: min(len(g1), len(g2))] + 0.6 * g2[: min(len(g1), len(g2))], fr(f0), 0.5, f"pearl glint at frame {f0}")
    for f0 in (524, 563, 602, 741, 947, 1007):
        cue(b, G.whoosh(0.5, r, 0.25, 500, 2600), fr(f0) - 0.25, 0.45, f"cut whoosh {f0}")
    cue(b, G.whoosh(1.2, r, 0.6, 300, 1800, tail=0.4), fr(694) - 0.6, 0.6, "to Japan")
    # pearls by the thousand: tiny clicks raining
    clicks = np.zeros(ns(2.8))
    for k in range(160):
        t0 = r.uniform(0, 2.6); L = ns(0.03); i = ns(t0)
        clicks[i:i + L] += bp(r.standard_normal(L), 2500, 7000, 1) * np.exp(-tt(0.03) / 0.004) * r.uniform(0.3, 1)
    cue(b, widen(clicks, r), fr(985), 0.6, "pearls pour off the rafts")
    # the crash
    cue(b, addm(I.timpani(55, 1.0, r, 2.5), I.cymbal(0.6, r, 2.2)), fr(1100), 0.9, "Great Depression hit: timpani + crash")
    cue(b, G.whoosh(0.9, r, 0.1, 2400, 300, tail=0.5), fr(1152), 0.7, "prices fall: falling whoosh")
    cue(b, I.timpani(41, 0.8, r, 2.0), fr(1152), 0.7, "prices fall: low thud")
    cue(b, G.whoosh(1.6, r, 0.8, 250, 1400, tail=0.6), fr(1419) - 0.8, 0.5, "sea to dunes")
    sand = G.whoosh(1.0, r, 0.5, 200, 900) * 0.8
    cue(b, sand, fr(1468), 0.5, "push down into the sand")
    cue(b, lp(colored(ns(1.2), r, 1.2), 200, 2) * np.exp(-tt(1.2) / 0.5) * 3, fr(1490), 0.6, "oil seeps up: low gurgle")
    cue(b, G.bubbles(1.5, r, 25, 80, 300, (0.03, 0.08)), fr(1490), 1.4, "oil bubbles")
    # the gusher
    cue(b, addm(I.timpani(45, 1.0, r, 3.0), G.splash_big(r) * 0.6), fr(1641), 1.0, "GUSHER: boom")
    roar_n = N - ns(fr(1641))
    roar = lp(colored(roar_n, r, 1.0), 900, 2) * (0.7 + 0.3 * smooth_noise(roar_n, r, 3.0))
    roar *= np.clip(np.arange(roar_n) / ns(0.25), 0, 1)
    cue(b, widen(roar, r) * 1.6, fr(1641), 0.8, "gusher roar (continuous)")
    cue(b, I.timpani(52, 0.8, r, 2.0), fr(1658), 0.7, "second surge")
    rain = G.bubbles(DUR - fr(1651), r, 30, 120, 600, (0.01, 0.03))
    cue(b, rain, fr(1651), 1.2, "oil splatters raining down")
    cheer = np.zeros((2, ns(3.5)))
    for k in range(6):
        place(cheer, pan(G.hurrah(r, r.uniform(110, 160), r.uniform(0.95, 1.1)), r.uniform(-0.6, 0.6)), r.uniform(0, 1.5))
    cheer = addm(cheer, G.applause(3.5, r, 14) * 0.25)
    cue(b, cheer, fr(1660), 0.5, "the crew cheers")
    return b


# ---------------------------------------------------------------- score
BPM = 96
BEAT = 60 / BPM
# D hijaz: D Eb F# G A Bb C
HIJ = [62, 63, 66, 67, 69, 70, 72, 74]
# Japanese in-sen on D: D Eb G A C
INSEN = [74, 75, 79, 81, 84, 86]


def drum_pattern(m, t0, t1, vel=0.7, r=None, claps=True):
    """khaleeji-ish frame drum: doum on 1 and the 'and' of 2, tak on 3; hand claps on 2 and 4"""
    t = t0
    while t < t1 - 1e-6:
        for off, kind in [(0, "doum"), (1.5, "doum"), (2, "tak"), (3.5, "tak")]:
            tb = t + off * BEAT
            if tb >= t1:
                continue
            if kind == "doum":
                m.append((I.timpani(70, vel * 0.9, r, 0.6), tb, 0.6))
            else:
                m.append((I.snare(vel * 0.45, r, 0.2, tune=1.4, snappy=0.3), tb, 0.5))
        if claps:
            for off in (1, 3):
                tb = t + off * BEAT
                if tb < t1:
                    m.append((I.brush(vel * 1.1, r, 0.18), tb, 0.9))
        t += 4 * BEAT


def melody(m, t0, notes, scale, r, inst="pluck", vel=0.6, step=0.5):
    t = t0
    for n in notes:
        if n is None:
            t += step * BEAT; continue
        deg, length = n if isinstance(n, tuple) else (n, 1)
        f = I.m2f(scale[deg % len(scale)] + 12 * (deg // len(scale)) - (12 if inst == "pluck" else 0))
        if inst == "pluck":
            x = addm(I.pluck(f, vel, r, 1.2, 0.6), 0.5 * I.pluck(f, vel * 0.6, r, 0.15, 0.9))  # double-struck oud
        else:
            x = I.musicbox(f, vel, r, 1.6)
        m.append((x, t, 1.0))
        t += step * BEAT * length


def score():
    r = rng(3)
    m = []
    # 1-2: hook + seafront, oud melody + drums
    drum_pattern(m, 0.0, fr(244), 0.7, r)
    phr = [0, 2, 3, 4, (3, 2), 2, 1, (2, 2), None, 4, 5, 4, 3, 2, (1, 2), 0, (0, 3)]
    melody(m, 0.05, phr, HIJ, r)
    melody(m, 4.05, phr, HIJ, r)
    for t0, ch in [(0, [50, 57, 62]), (4, [50, 55, 63]), (6, [50, 57, 62])]:
        m.append((I.pad([I.m2f(x) for x in ch], 2.2, 0.25, r, 0.4, 0.8), t0, 0.5))
    # 3: under water, hollow pad + slow plucks
    m.append((I.pad([I.m2f(x) for x in (50, 57, 63, 66)], fr(403 - 244), 0.35, r, 1.0, 1.0, warm=500), fr(244), 0.9))
    melody(m, fr(260), [4, None, None, 3, None, None, 2, None, None, (1, 3), None, 0], HIJ, r, vel=0.35)
    # 4-5: back on deck, pearl, merchants: full groove
    drum_pattern(m, fr(403), fr(694), 0.75, r)
    melody(m, fr(403), [4, 5, 6, (7, 2), 6, 4, (5, 2), 4, 3, (4, 3)], HIJ, r, vel=0.65)
    melody(m, fr(482) + 0.1, phr, HIJ, r)
    melody(m, fr(602), [0, 2, 3, 4, 5, 6, (7, 2), 6, 5, 4, (5, 3)], HIJ, r, vel=0.65)
    # 6-7: Japan, music box in in-sen, light taps
    for k, t0 in enumerate(np.arange(fr(694), fr(1066), 8 * BEAT)):
        melody(m, t0, [0, 2, 3, 4, (3, 2), 1, 0, (2, 4), 3, 4, (5, 2), 4, (3, 4)] if k % 2 == 0 else [5, 4, 3, (2, 2), 3, 1, (0, 6)], INSEN, r, inst="box", vel=0.5)
        m.append((I.pad([I.m2f(x) for x in (50, 57, 62)], 8 * BEAT, 0.2, r, 0.6, 0.6), t0, 0.5))
    for t0 in np.arange(fr(854), fr(1066), 2 * BEAT):
        m.append((I.brush(0.4, r, 0.2), t0, 0.6))
    # 8-10: the crash; sparse, minor, slowing
    m.append((I.pad([I.m2f(x) for x in (50, 53, 58, 63)], fr(1525 - 1100), 0.4, r, 0.5, 1.5, warm=650), fr(1100), 0.8))
    melody(m, fr(1110), [(4, 2), 3, (2, 2), 1, (0, 4), None, None, (2, 2), 1, (0, 6)], HIJ, r, vel=0.45, step=1.0)
    melody(m, fr(1350), [(3, 2), 4, (5, 4), None, (4, 2), (2, 2), (3, 6)], HIJ, r, vel=0.4, step=1.0)
    # rising build into Burgan
    for k, t0 in enumerate(np.arange(fr(1525), fr(1641), BEAT / 2)):
        m.append((I.timpani(60 + k * 0.4, 0.25 + 0.6 * k / 30, r, 0.4), t0, 0.5))
    # 11-12: the gusher, big groove + brass fanfare
    drum_pattern(m, fr(1641), DUR, 0.95, r)
    t = fr(1641)
    for deg, ln in [(0, 1), (4, 1), (7, 2), (6, 1), (7, 1), (9, 3), (7, 1), (6, 1), (4, 1), (7, 4)]:
        f = I.m2f(HIJ[deg % 8] + 12 * (deg // 8) - 12)
        m.append((I.brass(f, ln * BEAT * 0.95, 0.75, r, kind="horn"), t, 0.5))
        t += ln * BEAT
    melody(m, fr(1673), phr, HIJ, r, vel=0.7)
    out = np.zeros((2, N))
    for x, t0, g in m:
        place(out, x, t0, g)
    # end on a held chord and a clean tail
    tail = env_span(0, DUR, 0, 0.8)
    out *= tail[None, :]
    ir = make_ir(1.3, 5)
    return 0.8 * out + 0.25 * convolve_st(out, ir)[:, :N]


def limiter(x, ceil_db=-1.2):
    c = dbg(ceil_db)
    up = np.abs(x).max(axis=0)
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    look = ns(0.003)
    pk = maximum_filter1d(up, 2 * look + 1)
    g = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    g = np.minimum(g, uniform_filter1d(g, look * 2 + 1))
    return x * g[None, :]


def main():
    v = voice()
    s = sfx()
    mu = score()
    lv = integrated(v)
    # duck the music under the speech (envelope from the voice level, 3 dB)
    from scipy.ndimage import uniform_filter1d
    ve = uniform_filter1d(np.abs(v[0]), ns(0.25))
    speak = np.clip(ve / (np.percentile(ve, 90) * 0.5 + 1e-9), 0, 1)
    duck = dbg(-3.0 * speak)
    mu = mu * dbg((lv - 11.0 + 3.0) - integrated(mu)) * duck[None, :]   # music bed -13 LU under the voice, +3 dB standard
    s = s * dbg((lv - 12.0 - 6.0 + 6.0) - integrated(s))                 # SFX stem -12 LU, the -6 dB standard is the reference
    s *= dbg(-6.0 + 6.0)
    mix = v + mu + s
    g = dbg(-15.0 - integrated(mix))
    mix = limiter(mix * g)
    for name, x in [("stem_voice", v * g), ("stem_music", mu * g), ("stem_sfx", s * g)]:
        write_wav(os.path.join(OUT, name + ".wav"), x)
    write_wav(os.path.join(OUT, "mix.wav"), mix)
    with open(os.path.join(OUT, "cues.md"), "w") as fo:
        fo.write("# SFX cues (s, description)\n\n")
        for t, d in sorted(CUES):
            fo.write(f"- {t:6.2f}  {d}\n")
        fo.write(f"\nMix: {integrated(mix):.1f} LUFS integrated, true peak {true_peak(mix):.1f} dBTP, length {mix.shape[1] / SR:.3f} s\n")
    print(f"mix {integrated(mix):.1f} LUFS, TP {true_peak(mix):.1f} dBTP, {mix.shape[1] / SR:.3f} s")


if __name__ == "__main__":
    main()

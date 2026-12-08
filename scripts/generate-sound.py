"""Render the original Kill Engine effects to a single mono PCM sound sprite."""

from array import array
import json
from math import exp, pi, sin, tanh
from pathlib import Path
from random import Random
import sys
import wave

RATE = 32000
ROOT = Path(__file__).resolve().parents[1]
RNG = Random(1966)
TAU = 2 * pi
clips = []


def smooth(value):
    value = max(0, min(1, value))
    return value * value * (3 - 2 * value)


def lowpass(cutoff):
    coefficient = 1 - exp(-TAU * cutoff / RATE)
    memory = 0.0

    def step(sample):
        nonlocal memory
        memory += coefficient * (sample - memory)
        return memory

    return step


def air(bottom, top):
    high = lowpass(top)
    low = lowpass(bottom)

    def step():
        sample = RNG.uniform(-1, 1)
        return high(sample) - low(sample)

    return step


def add(name, seconds, render, peak):
    frames = round(seconds * RATE)
    body = []
    for frame in range(frames):
        t = frame / RATE
        edge = smooth(t / 0.004) * smooth((seconds - t - 1 / RATE) / 0.018)
        body.append(render(t, t / seconds) * edge)
    scale = 32767 * peak / max(map(abs, body))
    clips.append((name, array('h', (round(sample * scale) for sample in body))))


def paper(brightness, taps):
    brush = air(450, brightness)
    edge = air(1600, 7700)

    def render(t, u):
        sliding = brush() * (sin(pi * u) ** 2) * (0.28 + 0.09 * sin(TAU * 34 * t))
        for at, weight in taps:
            if t >= at:
                dt = t - at
                sliding += weight * exp(-dt * 115) * (
                    0.52 * edge() + 0.48 * sin(TAU * 340 * dt) * exp(-dt * 135)
                )
        return sliding

    return render


def gate(horizontal):
    steel = air(700, 8000)
    slide = air(380, 3000)
    hits = [(.012, .38, 0.89), (.102, 1, 1)] if horizontal else [(.013, .44, 1.11), (.060, 1, 1)]

    def render(t, u):
        sound = slide() * 0.17 * sin(pi * u) ** 4
        for at, weight, pitch in hits:
            if t >= at:
                dt = t - at
                body = sin(TAU * 263 * pitch * dt) * exp(-95 * dt)
                ring = sin(TAU * 1147 * pitch * dt) + .45 * sin(TAU * 1729 * pitch * dt)
                sound += weight * (.63 * body + .12 * ring * exp(-65 * dt) + .67 * steel() * exp(-155 * dt))
        return sound

    return render


def motor(low, high, change, load):
    # Uneven exhaust pulses and their resonances sit below intake, road and gear whine.
    phase = 0.0
    exhaust = lowpass(3100)
    body = lowpass(780)
    intake = air(180, 3000)
    road = air(520, 6500)
    pops = air(290, 4100)
    firing = (1, .74, .91, .80, 1, .82, .95, .69)

    def render(t, u):
        nonlocal phase
        throttle = smooth(u / .64)
        lift = smooth((u - .77) / .19)
        dip = exp(-((u - change) / .055) ** 2) if change else 0
        hz = (low + (high - low) * throttle - high * (.16 * lift + .13 * dip))
        hz *= 1 + .012 * sin(TAU * 10 * t) + .006 * sin(TAU * 19 * t)
        phase += hz / RATE
        cycle = phase % 1
        pulse = (exp(-cycle * 16) - .23 * exp(-cycle * 4)) * firing[int(phase) % len(firing)]
        vibration = sin(TAU * phase) + .5 * sin(pi * phase + .35)
        harmonics = .19 * sin(TAU * 2 * phase + .4) + .13 * sin(TAU * 3 * phase + .9)
        pressure = exhaust(pulse) - .8 * body(pulse)
        air_noise = intake() * (.10 + .22 * throttle) * (.6 + .4 * sin(TAU * phase))
        drive = .08 * sin(TAU * 5.13 * phase) + .035 * sin(TAU * 8.06 * phase)
        strain = tanh((1.9 * pressure + .37 * vibration + harmonics + air_noise + drive * throttle) * load)
        envelope = smooth(u / .13) * (1 - .48 * dip) * (1 - .77 * smooth((u - .64) / .36))
        backfire = sum(exp(-(u - hit) * 110) for hit in (.83, .91) if u >= hit)
        return (strain + .31 * road() * throttle) * envelope + .17 * pops() * backfire * load

    return render


def skid(t, u):
    pitch = TAU * (1460 * t - 365 * t * t + 2.35 * sin(TAU * 1.7 * t))
    bite = smooth(u / .07) * (1 - smooth(u)) * (.7 + .3 * sin(TAU * 22 * t) ** 2)
    rubber = (sin(pitch) + .43 * sin(pitch * 1.53) + .21 * sin(pitch * 2.07)) * .39
    clutch = sin(TAU * (150 * t - 74 * t * t)) * exp(-13 * t)
    return (rubber + skid_air() * .77) * bite + .34 * clutch


def rush(bottom, top, cooling=False):
    flow = air(bottom, top)
    buffeting = air(120, 640)

    def render(t, u):
        shape = sin(pi * u) ** (1.4 if cooling else 3)
        tremor = .79 + .13 * sin(TAU * 23 * t) + .08 * sin(TAU * 41 * t)
        return (flow() * tremor + .26 * buffeting()) * shape

    return render


def overheat():
    sparks = air(1150, 9400)
    steam = air(550, 4400)
    strikes = (.013, .039, .091, .124, .195, .227)

    def render(t, u):
        crackle = sum(exp(-(t - hit) * 150) for hit in strikes if t >= hit)
        clink = sin(TAU * (1080 * t - 590 * t * t)) * exp(-49 * t)
        return .64 * crackle * sparks() + .48 * steam() * sin(pi * u) ** 2 + .28 * clink

    return render


def brass(dt, frequency, duration, weight):
    envelope = smooth(dt / .044) * (1 - smooth((dt - duration) / .26))
    wobble = .29 * sin(TAU * 5.3 * dt) * smooth(dt / .18)
    phase = TAU * frequency * (dt - .0019 * (1 - exp(-39 * dt))) + wobble
    tone = sin(phase) + .48 * sin(2 * phase) + .28 * sin(3 * phase) + .15 * sin(4 * phase)
    return weight * tone * envelope


def stinger(notes, crowd):
    stands = air(380, 4600)
    drum = air(460, 6200)

    def render(t, u):
        chord = 0
        for at, frequency, duration, weight in notes:
            if t >= at:
                chord += brass(t - at, frequency, duration, weight)
            if t >= at + .073:
                chord += brass(t - at - .073, frequency * 1.001, duration, weight * .22)
        roll = sum(exp(-(t - hit) * 32) for hit in (.008, .18, .40, .49) if t >= hit)
        audience = stands() * crowd * sin(pi * u) ** 2 * (.76 + .24 * sin(TAU * 11 * t))
        return tanh(chord * .66) + .39 * drum() * roll + audience

    return render


add('card', .120, paper(4900, [(.025, .32), (.062, .46)]), .48)
add('cardBack', .110, paper(3600, [(.019, .28), (.054, .39)]), .43)
add('reveal', .226, paper(7400, [(.038, .63), (.096, 1), (.149, .56)]), .63)
add('confirm', .221, paper(4800, [(.035, .39), (.078, .48), (.125, 1)]), .65)
add('gear', .201, gate(False), .81)
add('gearAcross', .300, gate(True), .79)
add('engineShort', .422, motor(66, 112, None, .88), .81)
add('engine', .825, motor(72, 164, None, 1.06), .83)
add('engineFast', 1.360, motor(79, 196, .49, 1.18), .82)
add('boost', .733, motor(97, 221, .26, 1.53), .86)
skid_air = air(570, 6700)
add('spin', .569, skid, .79)
add('slip', .529, rush(300, 7400), .76)
add('cool', .476, rush(1100, 8300, cooling=True), .66)
add('heat', .360, overheat(), .71)
add('start', 1.24, stinger([
    (.03, 196, .16, .5), (.25, 261.63, .15, .58),
    (.50, 392, .39, .7), (.50, 261.63, .39, .42), (.50, 130.81, .39, .44),
], .48), .85)
add('finishLine', .827, stinger([
    (.13, 261.63, .16, .54), (.24, 392, .27, .56),
], .78), .77)
add('finish', 1.46, stinger([
    (.04, 349.23, .10, .64), (.20, 440, .13, .65),
    (.38, 523.25, .61, .73), (.38, 349.23, .61, .46), (.38, 174.61, .61, .54),
], .80), .87)

folder = ROOT / 'public' / 'assets' / 'audio'
folder.mkdir(exist_ok=True, parents=True)
cues = {}
offset = 0
spacer = array('h', [0]) * round(RATE * .025)
with wave.open(str(folder / 'kill-engine.wav'), 'wb') as output:
    output.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
    for name, clip in clips:
        cues[name] = [offset / RATE, len(clip) / RATE]
        offset += len(clip) + len(spacer)
        if sys.byteorder != 'little':
            clip.byteswap()
        output.writeframesraw(clip.tobytes() + spacer.tobytes())

manifest = ['{', *(
    '  ' + json.dumps(name) + ': ' + json.dumps(cue) + ','
    for name, cue in cues.items()
)]
manifest[-1] = manifest[-1].rstrip(',')
manifest.append('}')
(ROOT / 'src' / 'lib' / 'soundCues.json').write_text('\n'.join(manifest) + '\n', encoding='utf-8')

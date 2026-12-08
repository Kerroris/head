# Audio: formats and sound bank


## Files

- Mastered audio lives in `public/assets/audio/` of the repo, served at `assets/audio/<name>`.
- One-shots: MP3, 44.1 kHz, mono unless the stereo image matters (crowd, ambience), 128-160 kbps CBR.
- Loops: WAV PCM 16-bit, 44.1 kHz, mono, at most 4 s each, seamless (crossfaded join, no click). WAV avoids the MP3 encoder padding that breaks gapless loops in some browsers.
- Budget: all audio files together at most 3 MB. Loudness: one-shots about -16 LUFS integrated (short ones by peak), true peak at most -1 dBTP; loops about -20 LUFS. 20 ms fade-out on every cut, 3-5 ms fade-in, leading silence trimmed to under 10 ms.

## Manifest: `src/lib/soundBank.json`

```json
{
  "version": 1,
  "files": {
    "cards": { "src": "assets/audio/cards.mp3", "duration": 3.42 },
    "engine-loop": { "src": "assets/audio/engine-loop.wav", "duration": 2.0 }
  },
  "cues": {
    "card": [
      { "file": "cards", "offset": 0.00, "duration": 0.18, "gain": 1.0 },
      { "file": "cards", "offset": 0.25, "duration": 0.17, "gain": 0.9 }
    ]
  },
  "loops": {
    "engineIdle": { "file": "engine-loop", "loopStart": 0.0, "loopEnd": 2.0, "gain": 1.0, "baseGear": 1 }
  }
}
```

- `files.<id>.duration` is the real decoded length in seconds (ffprobe), so a check can prove every cue fits.
- A cue is an array of **variants**; the engine picks one at random, never the same one twice in a row when there are two or more.
- `gain` is linear, per variant, applied after mastering (fine balance only, 0.2-1.5).
- Several cues may share one file (a sprite) or use their own file.

## Cue names (all required)

| Cue | When it plays | Character |
|---|---|---|
| `card` | Player picks a card | Short crisp card snap or slide, 2-4 variants |
| `cardBack` | Player unpicks a card | Softer card slide |
| `shuffle` | Deck is reshuffled / hand dealt at race start | Riffle, under 1 s |
| `reveal` | Played cards are revealed for a car | Card flip(s) |
| `confirm` | Player confirms the plan | Firm, satisfying mechanical click/clunk, not a UI beep |
| `gear` | Lever moves within the gate | Metallic gearbox shift, short |
| `gearAcross` | Lever crosses the gate (skips) | Heavier shift with a clunk |
| `engineShort` | A car moves a few spaces | Short rev / pass, under 0.6 s |
| `engine` | A medium move | Pass-by, about 0.8-1 s |
| `engineFast` | A long move | Fast pass-by or acceleration, about 1.2-1.6 s |
| `boost` | Adrenaline or boost | Strong rev with turbo/whoosh character |
| `spin` | Spin-out in a corner | Tyre skid ending in a light impact |
| `crash` | Heavy spin (optional use by the engine) | Car crash, short tail |
| `slip` | Slipstream | Air whoosh past a car |
| `cool` | Cooling | Steam / air release hiss |
| `heat` | Heat taken | Engine strain or hot metal tick, short |
| `start` | Race start | Engines revving up, then launch |
| `finishLine` | A car crosses the finish line | Fast pass-by with a crowd swell |
| `finish` | Race over | Crowd cheer / applause, 1.5-2.5 s, fades out |

## Loops (all required)

| Loop | Use |
|---|---|
| `engineIdle` | The viewer's car idling on the race screen; the engine pitches it by gear (`baseGear` is the gear it was recorded at, default 1) |
| `ambience` | Distant track ambience (crowd murmur, far engines), very low, stereo allowed |

## Provenance

Every source file has a line in `CREDITS.md` (Spanish): title, author, site, license, URL. Only CC0, Pixabay Content License or Mixkit Free License. Exception: `ambience-loop.wav` comes from a recording the project author supplied for non-commercial use; it is marked so in `CREDITS.md` and must be replaced before any commercial use. No commercial game rips, no film or TV audio, no BBC (non-commercial), no names of brands, cars, tracks or games.

## Engine

The first trusted gesture unlocks Web Audio and loads card and lever files before the rest of the bank. Effects requested before their files are ready are skipped. The `ui`, `board` and `race` buses share the effects level. The `engine` and `ambience` buses share the motor level and dip by 6 dB during `start`, `finish`, `crash` and `finishLine`.

A move batch keeps the viewer and the nearest rivals, up to three cars with pass-bys. The mixer admits at most three engine one-shots, four voices per other cue and sixteen voices overall, including the loops. A displaced voice fades in 30 ms. A spin plays `crash` when the viewer loses at least three spaces or a rival loses at least four.

To install the mastered bank, replace `src/lib/soundBank.json` and place its referenced files in `public/assets/audio/`. Run `npm run check:sound`, then listen for transitions in both loops and check the balance of passes, impacts and finishes.

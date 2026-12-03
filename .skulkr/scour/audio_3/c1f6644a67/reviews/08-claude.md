## `spatialize`'s linear rolloff with a `rolloffFactor` above 1 falls to 0 well before `maxDistance`, where a `PannerNode` clamps the factor to 1
- where: packages/audio/src/spatialize.ts:86 (spatialize)
- scenario: `spatialize({x: 3000, y: 0}, {x: 0, y: 0}, { rolloff: 'linear', rolloffFactor: 4, maxDistance: 10000 })` → `1 - 4 * (2999/9999)` ≈ −0.2, clamped to gain 0. Web Audio clamps a linear model's `rolloffFactor` to its nominal range [0, 1], so a `PannerNode` with the same settings gives 1 − 0.2999 ≈ 0.70 there and reaches 0 only at `maxDistance`. The option's doc ("as a `PannerNode`'s does: gain there is 1 − `rolloffFactor`") and the 2026-11-23 ruling in `docs/unruled.md` both promise the PannerNode model; for a factor above 1 the code silences sources that a PannerNode still plays. `checkListener` accepts any factor of 0 or more, so this input gets through.
- evidence: read
- severity: low
- fix: packages/audio/src/spatialize.ts
- size: line
- cause: linear rolloffFactor not clamped to [0, 1]
- confidence: likely

## Brown noise is flat below about 150 Hz, not "-6 dB/octave down to a few Hz" as its comment says
- where: packages/audio/src/synthVoice.ts:47 (noiseSamples)
- scenario: `y = (y + 0.02 * white()) / 1.02` is a one-pole lowpass with its pole at 1/1.02 ≈ 0.9804, so the corner is −ln(0.9804)·fs/2π ≈ 138 Hz at 44.1 kHz (151 Hz at 48 kHz). Below that the spectrum is flat. A `playNoise({ noise: 'brown' })` therefore has none of the extra low end that brown noise is chosen for below ~150 Hz, and its spectrum also depends on the context's sample rate. The comment's "down to a few Hz" would need a leak around 1 − 1e-3 (for example `y = 0.999 * y + 0.02 * w`).
- evidence: read (worked out by hand, not run)
- severity: low
- size: line
- cause: leak coefficient too large for the stated corner
- confidence: likely

## Files read
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 2 findings, files read: 9 -->

## Brown noise's leaky integrator corners near 150 Hz, not "a few Hz", so the noise is flat below that
- where: packages/audio/src/synthVoice.ts:42 (noiseSamples)
- scenario: `playNoise({ noise: 'brown' })` on a 48 kHz context. The loop is `y = (y + 0.02·w) / 1.02`, a one-pole lowpass with pole a = 1/1.02 ≈ 0.9804. Its −3 dB corner is (1 − a)·fs / 2π ≈ 0.00312·fs: about 150 Hz at 48 kHz and 138 Hz at 44.1 kHz. Below that the spectrum is flat, like white noise, rather than falling at −6 dB/octave "down to a few Hz" as the comment says. So brown noise loses the low rumble it is used for. Because the coefficient is per sample, the corner also moves with the context's sample rate, even though the samples are seeded to be identical. A corner of a few Hz needs a ≈ 0.9995, for example `y = 0.9995·y + 0.0316·w` (RMS is normalized afterward anyway).
- evidence: read
- severity: low
- fix: packages/audio/src/synthVoice.ts
- size: line
- cause: leak coefficient too large for the stated corner
- confidence: sure

## Linear rolloff with `rolloffFactor` above 1 reaches silence before `maxDistance`, where a PannerNode clamps the factor to 1
- where: packages/audio/src/spatialize.ts:88 (spatialize)
- scenario: `spatialize(src, listener, { rolloff: 'linear', rolloffFactor: 2, refDistance: 1, maxDistance: 101 })` with the source 51 away. This gives gain 1 − 2·0.5 = 0, and the source stays silent from halfway out. The option's doc and the 2026-11-23 ruling say linear rolloff behaves "as a PannerNode's does". But the Web Audio spec clamps a linear model's `rolloffFactor` to [0, 1], so a PannerNode is at 0.5 there and reaches 0 only at `maxDistance`. `checkListener` accepts any factor of 0 or more, so the input is valid and the result differs from the model the docs cite.
- evidence: read
- severity: low
- fix: packages/audio/src/spatialize.ts
- size: line
- cause: linear model's rolloffFactor not clamped to 1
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

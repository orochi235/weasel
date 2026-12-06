# Findings: audio_1

## A delay effect's feedback loop holds its delay at one render quantum or more, so a `time` below ~2.7 ms plays longer than asked
- where: packages/audio/src/effects.ts:162 (createDelayEffect)
- scenario: `createDelayEffect(ctx, { time: 1 })`, or `setTime(0)`, which `checkTime` accepts (0..maxTime). The `DelayNode` sits in a cycle (`delay → loop → delay`), and the Web Audio spec clamps a cycled `DelayNode`'s `delayTime` to at least one render quantum (128 frames, 2.67 ms at 48 kHz). Both the wet tap and every repeat then sound at 2.67 ms, not 0 or 1 ms. The short times a flanger or comb sweep uses get the wrong pitch, and nothing says so. Should either refuse/document a floor of `128 / sampleRate` s, or build the 0-feedback path outside the cycle (a separate first-tap delay).
- evidence: read
- severity: low
- fix: packages/audio/src/effects.ts
- size: function
- cause: cycle minimum delay not reflected in the accepted range
- confidence: likely

## `resolveEnvelope` passes NaN through, though its type and doc promise every value in range
- where: packages/audio/src/envelope.ts:24 (resolveEnvelope)
- scenario: `resolveEnvelope({ attack: NaN })` → `Math.max(0, NaN)` is `NaN`, so `attack: NaN`; `sustain: NaN` survives the same way. `envelopePoints` then returns `at: NaN` breakpoints and `envelopeLevel` returns NaN. The engine's own paths call `checkEnvelope` first, but `resolveEnvelope`, `envelopeLevel` and `envelopePoints` are public exports (index.ts) and the docstring says "every value in range". It should throw a `RangeError` like the rest of the package's non-finite input does (unruled.md, audit round eleven).
- evidence: read
- severity: low
- fix: packages/audio/src/envelope.ts
- size: line
- cause: Math.max/Math.min do not filter NaN
- confidence: sure

## `biquadCoefficients` returns NaN coefficients for a non-finite frequency, Q or gain instead of throwing
- where: packages/audio/src/biquad.ts:32 (biquadCoefficients)
- scenario: `biquadCoefficients('lowpass', NaN, 48000)` → `Math.min(Math.max(NaN, 1e-3), …)` is NaN, so every coefficient is NaN and `biquadResponseDb` reads NaN; same for `Q: NaN` or `gain: NaN`. The doc lists a bad `type` as its only throw, and the package's rule elsewhere is that non-finite input throws `RangeError` (unruled.md, audit round eleven). A caller drawing a response curve from a slider value gets a blank curve with no error.
- evidence: read
- severity: low
- fix: packages/audio/src/biquad.ts
- size: line
- cause: no finiteness check on numeric inputs
- confidence: sure

## Files read
packages/audio/src/analyser.ts
packages/audio/src/audioTime.ts
packages/audio/src/biquad.ts
packages/audio/src/buses.ts
packages/audio/src/createAudioEngine.ts
packages/audio/src/effects.ts
packages/audio/src/envelope.ts
packages/audio/src/impulse.ts
packages/audio/src/index.ts
packages/audio/src/insertPlan.ts
packages/audio/src/insertPump.ts

<!-- done: 3 findings, files read: 11 -->

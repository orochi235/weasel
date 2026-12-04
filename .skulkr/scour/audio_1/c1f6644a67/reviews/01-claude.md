# Findings: audio_1

No defect I would defend to a fixer survived tracing. Checked and cleared, for the record:

- `biquadCoefficients` against the Web Audio spec formulas for every type (lowpass/highpass Q in dB, shelves at S = 1, peaking/bandpass/notch/allpass on alpha_Q); `biquadResponseDb` magnitude.
- `envelopePoints` vs `envelopeLevel` for gate before, inside, and at the end of the attack and decay, with zero attack, decay and release.
- `nextStep` ordering for moves, removals and splices; `createInsertPump` re-entry when `afterRamp` calls back synchronously (every step then has the same sub-microsecond fade, so no async ramp is left uncancelable).
- `afterRamp` across suspend, resume and close; listener removal on cancel.
- Bus gain/mute/solo recomputation and resumed ramps; engine teardown order (taps, graphs, inserts, tick timer, owned vs. passed context); engine graph and analyser wrappers.
- `impulseResponse` range checks; delay/reverb/compressor/filter effect wiring and validation.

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

<!-- done: 0 findings, files read: 11 -->

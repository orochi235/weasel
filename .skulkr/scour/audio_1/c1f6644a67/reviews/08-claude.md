## `createAudioEngine` silently runs an unknown `synthVoices` value as `'nodes'`
- where: packages/audio/src/createAudioEngine.ts:149 (engineSynth)
- scenario: a JS caller (or a config read from JSON) passes `synthVoices: 'Worklet'` or `'worklets'`. `opts.synthVoices === 'worklet'` is false, so every synth voice plays on nodes with no error or warning, and `unlock()` resolves without the worklet ever loading. Every other enumerated engine option (`steal`, `rolloff`) throws a `RangeError` on an unknown value before anything is made (docs/unruled.md, round seventy-eight: "as every other engine option throws"), so this one option answers the same question the other way.
- evidence: read
- severity: low
- fix: packages/audio/src/createAudioEngine.ts, packages/audio/src/patchCheck.ts
- size: line
- cause: unvalidated enum option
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

<!-- done: 1 findings, files read: 11 -->

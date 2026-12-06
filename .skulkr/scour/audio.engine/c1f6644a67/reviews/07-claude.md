## An insert whose splice-in throws wedges the whole chain: every later edit rethrows it, and `add` never hands back the slot
- where: packages/audio/src/insertPump.ts:35 (pump)
- scenario: `bus.inserts.add(effect)` where `effect.input`/`output` belong to another context (say an effect built on an `OfflineAudioContext` for a preview). `add` splices the slot into `order` and marks the effect `used`, then `pump()` → `route.begin` → `buildSlot` → `n.in.connect(s.effect.input)` throws `InvalidAccessError`. `add` throws, so the caller never gets the handle, but the slot stays in `order`. Every later `add`, `moveTo` or `remove` on that bus calls `pump()`, `nextStep` returns the same `in` step for the stuck slot, and that call throws the same error. The bus's chain cannot be edited until the consumer finds the stuck slot in `slots()` and removes it. Expected: a refused effect leaves the chain as it was (taken back out of `order` and `used`), so one bad add does not break the bus. If `effect.output.connect(n.wet)` is what throws, `n.in` is also left wired to the effect.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts, packages/audio/src/insertSlot.ts
- size: function
- cause: no rollback when a step's begin throws
- confidence: likely

## `resolveEnvelope` passes NaN times and sustain through, though its doc promises every value in range
- where: packages/audio/src/envelope.ts:24 (resolveEnvelope)
- scenario: `resolveEnvelope({ attack: NaN })` (a cleared numeric field parsed with `parseFloat('')`) returns `attack: NaN`, because `Math.max(0, NaN)` and `Math.min(1, NaN)` are NaN. `envelopePoints` then returns `[{ at: 0, value: 0 }]` plus NaN-timed points, and `envelopeLevel` answers NaN at every time. `ResolvedEnvelope` is documented as "every default filled in and every value in range". The engine's own voices are protected by `checkEnvelope` in `synthVoice.ts`, but the exported `resolveEnvelope`/`envelopePoints`/`envelopeLevel` are not. Expected: throw a `RangeError`, as the rest of the package does on non-finite input, or treat NaN as unset.
- evidence: read
- severity: low
- size: line
- cause: Math.max/min do not filter NaN
- confidence: sure

## The delay insert's feedback loop silently raises any `time` under one render quantum (about 2.7 ms) to that quantum
- where: packages/audio/src/effects.ts:162 (createDelayEffect)
- scenario: `createDelayEffect(ctx, { time: 1 })` or `setTime(0.5)` is accepted, because `checkTime` allows 0..maxTime. But `delay` sits in the `delay → loop → delay` cycle, and Web Audio clamps a `DelayNode` inside a cycle to at least 128 frames. So the repeats arrive at about 2.67 ms at 48 kHz, not the time asked for. Short comb, flanger and chorus settings (0.5–3 ms) get the wrong pitch, with nothing to say so. Expected: refuse a time under 128 / sampleRate s, or document that floor.
- evidence: read
- severity: low
- size: line
- cause: unchecked Web Audio cycle clamp
- confidence: likely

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

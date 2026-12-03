## An effect whose wiring throws stays in the chain with no handle, and wedges every later edit
- where: packages/audio/src/inserts.ts:138 (createInsertChain, chain.add)
- scenario: `chain.add(effect)` where `effect.input` belongs to another `AudioContext` (or any node whose `connect` throws). `add` pushes the slot into `order` and marks the effect `used`, then `pump()` → `route.begin` → `spliceIn` → `buildSlot` throws `InvalidAccessError` out of `add`, so the caller never gets the slot's handle. The slot stays in `order`, never live, so `nextStep` returns the same splice-in on every later pump: every following `add`, `moveTo`, `remove` and `clear` rethrows the same error, and `settled()` waits forever because `next()` is never null. Should leave the chain as it was (take the slot back out of `order` and `used`) before rethrowing.
- evidence: read
- severity: medium
- fix: packages/audio/src/inserts.ts, packages/audio/src/insertPump.ts
- size: function
- cause: state committed before a throwing step
- confidence: likely

## A NaN insert index lands at the front instead of being refused or clamped
- where: packages/audio/src/inserts.ts:117 (slot handle moveTo), packages/audio/src/inserts.ts:141 (chain.add)
- scenario: `slot.moveTo(NaN)` or `add(effect, { index: NaN })` (e.g. an index computed from an empty lookup): `Math.max(0, Math.min(NaN, n))` is NaN and `splice(NaN, 0, s)` treats it as 0, so the effect silently moves to the head of the chain. The doc says the index is "Clamped"; a non-finite index should throw or fall back to the end like a missing one.
- evidence: read
- severity: low
- size: line
- cause: NaN passes through min/max clamp
- confidence: sure

## patternVoicePeaks takes an unchecked lookahead, and a NaN or negative one gives a wrong peak silently
- where: packages/audio/src/patternLoad.ts:43 (patternVoicePeaks)
- scenario: `opts.lookahead` NaN → every span's `from` is NaN, the edge sort's comparator returns NaN and the order (and so the peak) is arbitrary; a negative lookahead larger than a short span's sound time gives `until < from`, so that span counts −1 before +1 and the peak undercounts. The engine refuses both via `checkSchedulerTiming`; this function, documented as taking the engine's value, should run `checkSpan('scheduler lookahead', …)` like it checks tempo and length.
- evidence: read
- severity: low
- size: line
- cause: option not validated
- confidence: sure

## Files read
packages/audio/src/insertRoute.ts
packages/audio/src/insertSlot.ts
packages/audio/src/inserts.ts
packages/audio/src/lerp.ts
packages/audio/src/liveVoice.ts
packages/audio/src/oscillator.ts
packages/audio/src/param.ts
packages/audio/src/patchCheck.ts
packages/audio/src/patternLoad.ts
packages/audio/src/patternPlayer.ts
packages/audio/src/pbt.fixture.ts
packages/audio/src/periodicWave.ts
packages/audio/src/pitch.ts
packages/audio/src/resumeWatch.ts
packages/audio/src/scheduler.ts

<!-- done: 3 findings, files read: 15 -->

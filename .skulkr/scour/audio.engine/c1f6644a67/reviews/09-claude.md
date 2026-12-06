# Findings: audio_1

## Moving an insert later in the chain takes every effect it passes out of the graph, instead of the one that moved
- where: packages/audio/src/insertPlan.ts:13 (nextStep)
- scenario: bus inserts live `[A, B, C]` (say EQ, compressor, reverb); `A.moveTo(2)` makes `order` `[B, C, A]`. `nextStep` compares `live[i]` against `wanted[i]` and takes out `wanted[i]` at the first mismatch: i=0 → out B; then live `[A, C]` vs wanted `[C, A]` → out C; then in B at 0, in C at 1. Four sequential crossfades, during which the compressor and reverb (which the user did not move) are both bypassed — the reverb tail cuts and the level jumps — where taking A out and splicing it back at the end is two crossfades with only A briefly missing. In general, moving an effect d places toward the end drops d other effects; moving one toward the front is handled with the one out/in it should be (`[A,B,C]`, `C.moveTo(0)` → out C, in C at 0).
- evidence: read (traced the steps by hand against `insertRoute`'s `live`)
- severity: medium
- fix: packages/audio/src/insertPlan.ts
- size: function
- cause: mismatch resolved by removing the wanted slot rather than the misplaced live one (no minimal out-set, e.g. keep a longest increasing subsequence of live in order positions)
- confidence: sure

## A fade that finishes synchronously inside `afterRamp` leaves the pump's `cancel` pointing at the finished timer, so `stop()` misses the fade in flight
- where: packages/audio/src/insertPump.ts:48 (pump)
- scenario: `busy = true; cancel = afterRamp(..., cb)` — when `cb` runs before `afterRamp` returns (the ramp end is ≤1e-6 s away, i.e. a `fadeMs` of 0.001 ms or less, which `checkSpan` accepts; or the context is `closed`), `cb` sets `cancel = null`, finishes, and re-enters `pump()`, which may start the next step's fade and set `cancel` to that fade's canceler. The outer assignment then overwrites `cancel` with the already-spent first canceler. A later `stop()` (bus graph / engine `dispose`) cancels nothing; the live fade's callback later runs `finish()` on links `route.drop()` already cut, and `unlink`'s `from.disconnect(gain)` throws `InvalidAccessError` from a timer callback.
- evidence: read
- severity: low
- fix: packages/audio/src/insertPump.ts
- size: line
- cause: assignment of afterRamp's return after its callback may already have run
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

<!-- done: 2 findings, files read: 11 -->

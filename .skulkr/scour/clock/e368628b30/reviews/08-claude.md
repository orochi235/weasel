## An endless-duration looping clock given a finite duration lands in a different pass by `duration =` than by `declare`/`override`
- where: packages/clock/src/clock.ts:141 (applyRun) vs packages/clock/src/clock.ts:107 (setDuration)
- scenario: `createClock({ loop: true, rate: 1 })` (no duration) played to `elapsed` 5500. `clock.duration = 1000` takes setDuration's non-finite branch: span stays `1000 * Infinity`, `elapsed` is kept at 5500, so the clock reads pass 5, phase 0.5. The same change through `handle.override({ duration: 1000 })` or `handle.declare({ duration: 1000, loop: true })` takes applyRun, which uses `{ pass: 0, into: run.elapsed }` when the old duration is not finite. `placeIn(run, 0, 5500)` then clamps `into` to the pass, so the clock stands at 1000 (pass 0, phase 1, edge). One question, "where does an endless clock stand once it gets a finite duration?", has two answers depending on the call used, so a transport that writes `duration` and a host that declares put the playhead in different passes. For `loop: false` both paths happen to agree (clamped to 1000).
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: function
- cause: two infinite→finite paths, one keeps elapsed and one collapses into pass 0
- confidence: sure

## `clockPosition` records no `loop`, so a run whose loop a transport toggled reopens clamped to the declared run
- where: packages/clock/src/clock.ts:10 (clockPosition), packages/clock/src/clock.ts:294 (createClock)
- scenario: spec `{ duration: 1000, loop: false }`. A transport sets `clock.loop = true` (declare keeps such a toggle as live state), and the clock plays to `elapsed` 5500. `clockPosition` returns `{ elapsed: 5500, rate: 1 }` with no loop field, and `createClock(spec, at)` opens with `loop: false`, so `clamp` puts `elapsed` at 1000 and the reopened clock reads ended. The pass it stood in, and its playback, are lost. `duration` and `origin` both get recorded when they differ from the declaration, but `loop`, the other runtime-mutable span field, does not.
- evidence: read
- severity: low
- fix: packages/clock/src/types.ts, packages/clock/src/clock.ts
- size: function
- cause: ClockPosition lacks loop
- confidence: likely

## Files read
packages/clock/src/clock.ts
packages/clock/src/hold.ts
packages/clock/src/index.ts
packages/clock/src/mixFollow.ts
packages/clock/src/pbt.fixture.ts
packages/clock/src/place.ts
packages/clock/src/ramp.ts
packages/clock/src/react.ts
packages/clock/src/registry.ts
packages/clock/src/speeds.ts
packages/clock/src/types.ts
packages/clock/src/useClockLoop.ts
packages/clock/src/validate.ts

<!-- done: 2 findings, files read: 13 -->

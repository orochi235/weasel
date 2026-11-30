## clockPosition drops a loop set since the declaration, so a reopened run in a later pass opens ended
- where: packages/clock/src/clock.ts:10 (clockPosition)
- scenario: spec `{ duration: 1000 }`; a transport toggles `clock.loop = true` (labkit's TrialTransport does) and the clock plays to elapsed 3500 (pass 3). `clockPosition` records `{ elapsed: 3500, rate }` with no loop. `createClock(spec, at)` opens with the declared `loop: false`, span 1000, and clamps elapsed to 1000: the run reopens ended at the end of pass 0 instead of 500 ms into pass 3 with the loop on. `ClockPosition` records `duration` and `origin` when they differ from the declaration but not `loop`, and `createClock` ignores any loop in `at`.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: position record omits runtime loop
- confidence: likely

## A change a subscriber makes during a sync is partly undone when the sync finishes
- where: packages/clock/src/clock.ts:181 (syncTo)
- scenario: a `subscribe` listener reacts to the end-of-run (or ramp-settled) notification, which `syncTo` emits mid-sync, by calling `seek(t, 'end')` on a pass line. Back in `syncTo`, `run.elapsed !== before` sets `run.edge = false`, so the clock reads as the start of the next pass rather than the end the seek asked for. The same tail sets `run.changed = false` and `slept = isInert(run)` over the listener's change. Separately, the ramp-settled emit inside `advance` fires before `elapsed` is moved for the frame, so listeners read the previous frame's `elapsed`/`ended`.
- evidence: read
- severity: low
- size: function
- cause: post-emit bookkeeping overwrites re-entrant writes
- confidence: likely

## createClock with a reopened position accepts a `start: 'end'` spec whose run never ends, and reset() then throws
- where: packages/clock/src/clock.ts:313 (createClock)
- scenario: `createClock({ start: 'end' }, { elapsed: 500, rate: 0 })` opens without error, because `opening()` (the only check of `'end'` against an endless run) runs only when `at` is absent. `createClock({ start: 'end' })` throws for the same spec, and `declare` refuses it. A later `handle.reset()` calls `opening()` and throws a RangeError from a Reset button.
- evidence: read
- severity: low
- size: line
- cause: validation runs only on the no-position path
- confidence: sure

## clockPosition records a mid-ramp rate and drops the ramp
- where: packages/clock/src/clock.ts:17 (clockPosition)
- scenario: `clock.ramp(1, 2000)` from rate 0, recorded 500 ms in: the record holds rate 0.25 and no ramp. Reopened, the clock plays at 0.25 indefinitely instead of reaching 1.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: ramp target not recorded
- confidence: sure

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

<!-- done: 4 findings, files read: 13 -->

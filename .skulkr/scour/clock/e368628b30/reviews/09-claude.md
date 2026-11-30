# Findings: clock

## An endless clock given a finite looping duration lands in pass 0 through `declare`/`override`, but keeps its pass through a `duration` write
- where: packages/clock/src/clock.ts:142 (applyRun)
- scenario: the clock is `{ loop: true }` with no duration and plays to elapsed 5000. `handle.declare({ duration: 1000, loop: true })`: `applyRun` sees a non-finite old duration, takes `{ pass: 0, into: 5000 }`, and `placeIn(0, 5000)` clamps to 1000, the end of pass 0. The same change made as `clock.duration = 1000` goes through `setDuration`'s non-finite branch, which keeps elapsed at 5000 (pass 5). So the same Infinity → finite transition is decided two ways. With `loop: false` the two agree only because the run clamps both to 1000.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: function
- cause: endless → finite handled separately in setDuration and applyRun
- confidence: sure

## A ramp that settles notifies subscribers before the frame's elapsed is written
- where: packages/clock/src/clock.ts:157 (advance), called from syncTo:166
- scenario: `clock.ramp(0, 100)` and a frame arrives that finishes the ramp. `advance` calls `hub.subs.emit()` while `run.elapsed` still holds the previous frame's value; `syncTo` adds `moved` only after that. A subscriber that reads `elapsed`/`phase`/`ended` on settle (a transport readout, a "ramp finished" handler) sees the time from before the frame. If the same frame also ends the run, it gets a second emit later. The subscriber should see the time the ramp actually stopped at.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: function
- cause: emit inside advance before elapsed update
- confidence: sure

## `reset()` throws on a clock reopened from a position whose spec opens at `'end'` with no duration
- where: packages/clock/src/clock.ts:297 (createClock → opening, reset)
- scenario: `createClock({ start: 'end' }, { elapsed: 500, rate: 0 })`. With no `at`, `opening()` would throw here, but with a position it is never called, so construction succeeds. `declaredEnd` is Infinity and `run.span` is Infinity, so a later `handle.reset()` throws "a run that never ends has no 'end' to start at" from a button handler. This should fail when the clock is created, as it does without `at` and as `declare` does.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: line
- cause: 'end' check only reached via opening()
- confidence: sure

## `clockPosition` records a ramping clock's mid-ramp rate and loses the ramp
- where: packages/clock/src/clock.ts:10 (clockPosition)
- scenario: a transport eases from 0 to 1 over 500 ms with `clock.ramp(1, 500)`, and a record is saved 100 ms in. `ClockPosition` stores `rate: 0.2` and has no field for the ramp target, so the reopened clock plays on at 0.2 forever instead of reaching 1.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: ClockPosition has no ramp target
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

<!-- done: 4 findings, files read: 13 -->

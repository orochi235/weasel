## A seek made by a subscriber when a ramp settles is shifted by that frame's move
- where: packages/clock/src/clock.ts:166 (advance), packages/clock/src/clock.ts:176 (syncTo)
- scenario: `clock.ramp(0, 300)` eases to a stop; a `subscribe` listener snaps the playhead when `ramping` turns false (`clock.seek(snap)`, or `holdAt(handle, t)`). `advance` emits `subs` from inside the step, before `syncTo` adds the step to `elapsed`. The listener's seek lands, and then `run.elapsed = run.elapsed + moved` adds the frame's area on top. The clock stands at `snap + moved` instead of `snap`. A hold placed there then reads as moved: `pending` reports a time it never reaches, and the hold's own listener sees nothing to correct. The listener also reads the old `elapsed` while the rate it sees is already the new one.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: function
- cause: a notification goes out in the middle of an update
- confidence: sure

## syncTo erases the edge and the `changed` flag that a listener set during its own emits
- where: packages/clock/src/clock.ts:192 (syncTo)
- scenario: at the end of a run, `syncTo` emits `subs` and a listener answers. Say it calls `clock.seek(t, 'end')` on a pass line, or `declare`/`override`, which have `placeIn` write `edge = true`. After the emit, `syncTo` runs `run.changed = false`, and because `elapsed !== before` it also clears `run.edge`. The clock now reads as the start of the next pass instead of the end of the one before, and `onFrame` reports that pass. A listener whose change leaves `elapsed` where it was (a `duration` write that keeps the end) loses its `changed` flag. The clock then sleeps, and no `onFrame` follows the change.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: function
- cause: a notification goes out before the sync's bookkeeping is done
- confidence: likely

## Lengthening an endless run to a finite one gives two answers: a `duration` write or a `declare`/`override`
- where: packages/clock/src/clock.ts:107 (setDuration) vs packages/clock/src/clock.ts:149 (applyRun)
- scenario: a clock with `loop: true` and no duration has played 10 000 ms. `clock.duration = 3000` keeps elapsed at 10 000 (pass 3, 1000 ms in): its infinite branch clamps `elapsed` to the span. `handle.override({ duration: 3000 })` or `declare({ duration: 3000, loop: true })` goes through `placeIn(run, 0, 10000)`, which pins the clock to the end of pass 0 (3000, edge). The same change moves the playhead to different places depending on which call made it. Neither matches the `duration` doc either ("a write keeps pass and phase", which for an endless run would mean pass 0, phase 0).
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: two pathways decide where an endless run lands
- confidence: sure

## One clock's throwing sync stops the frame loop for every clock in the registry
- where: packages/clock/src/useClockLoop.ts:89 (useClockLoop frame callback)
- scenario: a clock's mix throws on `seek` past its tape (`ClockSpec.mix` documents that throw), and `followMix` calls `seek` from inside `clock.sync`. The exception leaves the frame callback in the middle of the loop. Clocks later in `entries.current` are not synced that frame, and `loop.request()` never runs. Every other clock freezes until some other change wakes the loop, and the throw recurs on every frame after that.
- evidence: read
- severity: low
- size: function
- cause: no isolation between the clocks in one loop
- confidence: likely

## reset() on a reopened clock skips the start checks that createClock gives a new run
- where: packages/clock/src/clock.ts:351 (reset), packages/clock/src/clock.ts:324 (opening)
- scenario: `createClock(spec, at)` checks `opening()` only when there is no `at`. A reopened clock with `spec.start: NaN` opens fine. `reset()` then writes `run.elapsed = NaN`, and every reading after that is NaN. The same goes for `start: 'end'` on a declared endless run reopened under a recorded finite `at.duration`: `reset()` throws "a run that never ends has no 'end'", even though `createClock` accepted the clock.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: line
- cause: opening is checked only on the path without `at`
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

<!-- done: 5 findings, files read: 13 -->

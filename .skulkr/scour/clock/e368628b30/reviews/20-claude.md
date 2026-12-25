# Findings: clock

## A clock with a mix playing backward stops at the earliest time its history keeps without telling subscribers
- where: packages/clock/src/sync.ts:57 (advance)
- scenario: `createClock({ duration: 10_000, rate: 1, keep: 500, mix })`, played to 1500, then `clock.rate = -1` and synced on. At about 1000, blits' `driven` holds the clock at the history floor and sets its rate to 0. `clock.rate` now reads 0, but `advance` returns `counts && (stopAtEnd(...) || (wasRamping && ramping === null))`. `stopAtEnd` is false, since `elapsed` is above 0, and there was no ramp, so `hub.subs` never emits. A transport control or a saved record still shows the clock playing. `Clock.subscribe` says it is called on a rate change, and stopping at 0 or at the span does notify. An endless clock with the default one-minute `keep` reaches this by playing back for a minute.
- evidence: read
- severity: medium
- size: function
- cause: a stop made by the transport itself is not counted as a change of rate
- confidence: sure

## `restart()` on a clock that opens at its end to play backward puts it at 0, where it stops at once
- where: packages/clock/src/clock.ts:316 (restart)
- scenario: `createClock({ duration: 1000, start: 'end', rate: -1 })` plays from 1000 back to 0. `restart()` computes `at = 1000 >= run.span` and starts over at 0 with the opening rate, -1. The next counted sync finds the clock at 0 heading down, sets the rate to 0 and ends. Nothing plays. A run that opens at -1 should start over from its end, as `reset()` does.
- evidence: read
- severity: medium
- size: line
- cause: "opens at the end" is taken to mean "nothing left to play" whatever the opening rate's sign
- confidence: sure

## An override that gives only an origin throws away a duration written to the clock
- where: packages/clock/src/clock.ts:341 (override), packages/clock/src/run.ts:124 (applyRun)
- scenario: `h = createClock({ duration: 1000 })`; the content grows and `h.clock.duration = 3000`; the clock seeks to 2500; then `h.override({ origin: -50 })`. `applyRun` takes `override.duration ?? declared.duration`, so the duration drops back to 1000 and the playhead is clamped to 1000. `override(null)` with no override in force does the same. A `loop` set at runtime is carried through both calls (`loop: run.loop`), but a `duration` set at runtime is not, though `Clock.duration` is documented as the way to change a run whose length follows its content.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/run.ts
- size: function
- cause: a runtime duration write is not recorded apart from the declared duration
- confidence: likely

## Declaring or overriding a clock that is not seekable loses the pass end it stands at, even when nothing changed
- where: packages/clock/src/run.ts:147 (applyRun)
- scenario: `h = createClock({ duration: 400, loop: true, seekable: false, step: 30 })`; `h.runTo(800, { line: 'end' })` reads pass 1, phase 1. `h.declare({ duration: 400, loop: true, seekable: false, speed: 2 })` takes the non-seekable branch, which always sets `run.edge = false`, so the clock now reads pass 2, phase 0 and a still jumps from the last frame of a pass to the first of the next. `declare` promises to keep the pass and the time shown within it, and a seekable clock keeps both. Writing `clock.loop` on the same clock also keeps the edge.
- evidence: read
- severity: medium
- size: line
- cause: the edge flag is cleared even where neither `elapsed` nor the duration changed
- confidence: sure

## A clock made endless at runtime comes back finite from a record stored as JSON
- where: packages/clock/src/clock.ts:42 (clockPosition), packages/clock/src/clock.ts:201 (createClock)
- scenario: `createClock({ duration: 1000 })`, `clock.duration = Infinity`, `clock.seek(5000)`. `clockPosition(clock, 1000)` gives `duration: Infinity`, which `JSON.stringify` writes as `null`. On reopening, `at?.duration ?? spec.duration` reads that null as "the declaration's", so the run is 1000 ms long again and the playhead is clamped to 1000. `loop: Infinity` is lost the same way. `measured` already writes an endless run as `null` for this reason, but `createClock` never reads it.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: Infinity put in a field meant to be stored, where null and absent mean something else
- confidence: likely

## A mix clock whose length grows keeps only the history of its opening length
- where: packages/clock/src/clock.ts:71 (keepFor), packages/clock/src/clock.ts:219 (createClock)
- scenario: `createClock({ duration: 1000, rate: 1, mix })` with no `keep`, then `clock.duration = 10_000` as the content grows, played to 9000. `keepFor` ran once, with the opening span, so the transport keeps 1000 ms. `seek(0)` lands at about 8000 instead of 0, and most of the run cannot be scrubbed. `ClockSpec.keep` says the default is the run's length when it ends. A mix made again by `remake` is sized by the current run, so the same clock keeps a different amount depending on whether it was ever remade.
- evidence: read
- severity: medium
- size: design
- cause: the default history length is fixed at opening and not revisited when the span grows
- confidence: likely

## Pausing a clock whose mix was read as `inert` lets it run on for one more frame
- where: packages/clock/src/clock.ts:238 (the run's `rate` setter), packages/clock/src/sync.ts:42 (advance)
- scenario: a clock at rate 1 with a blits mix that has no voice left playing, and a host that reads `mix.inert` each frame to skip drawing. That read marks the mix asleep, and blits then puts a rate write off to the next sync (`setRamp` stores `dozedRamp`), counting the gap before it at the old rate. `clock.rate = 0` reads back as 0, but the next `clock.sync` still moves `elapsed` by a whole frame gap at rate 1. A clock with no mix, or a mix nobody asked, stops where it was paused. A change of speed or direction is late by the same frame.
- evidence: read
- severity: low
- size: function
- cause: blits' deferral of rate writes on a sleeping mix is not accounted for by a clock that is still counting
- confidence: likely

## A clock restarted from `onFrame` as it ends loses its first frame, though one restarted from `subscribe` does not
- where: packages/clock/src/sync.ts:87 (syncTo)
- scenario: a clock reaches its end in a sync, and a listener calls `handle.restart()` with an opening rate of 1. From `clock.subscribe`, `run.slept` is worked out again after the emit, so the next sync counts its whole gap. From `handle.onFrame`, the emit comes after that and `run.slept` stays true, so the next sync only records the time and the clock stands at 0 for one more frame. The same happens to a rate set from `onFrame` on any sync that left the clock inert.
- evidence: read
- severity: low
- size: line
- cause: `slept` is recomputed after the subscriber emit but not after the frame emit
- confidence: sure

## Reopening an ended run under a declaration with more passes shows the start of the next pass
- where: packages/clock/src/clock.ts:247 (createClock)
- scenario: a run of `{ duration: 1000 }` ends at 1000, and `clockPosition` records `elapsed: 1000, pass: 0` with no `passEnd`, since `passEnd` is written only when the clock has not ended. The spec is edited to `loop: true` and the clock reopened from the record: `createClock` reads only `passEnd`, so it opens at pass 1, phase 0. `declare({ duration: 1000, loop: true })` on the live clock, `clock.loop = true`, and `holdPosition` with the same record all leave it at pass 0, phase 1. `ClockPosition.pass` exists so that the end of one pass is not taken for the start of the next, and this path ignores it.
- evidence: read
- severity: low
- size: line
- cause: `createClock` does not read the recorded `pass`
- confidence: likely

## A target moved into another window while the loop sleeps leaves its clock frozen
- where: packages/clock/src/useClockLoop.ts:177 (useClockLoop, `check`)
- scenario: the only playing clock's target is scrolled out of view, so the loop sleeps and polls every 250 ms. The same element is then adopted into a popout, where it is visible. `check` calls `surfaced`, which reads `seen`, still false for that element. Only `syncObserved` moves an element to its new document's observer, and it runs only in a frame or when the registry changes. The old document's observer never reports the element as intersecting, so no frame is asked for and the clock stays frozen in plain view until something else wakes the loop. Replacing the element is caught by the poll; moving it is not.
- evidence: read
- severity: low
- size: line
- cause: the sleeping poll does not refresh which observer watches each target
- confidence: likely

## `Reading` accepts a `hold` on a reading that stands still, which never lets go
- where: packages/clock/src/reading.ts:36 (holdEndOf), packages/clock/src/reading.ts:6 (Reading)
- scenario: `{ value: 10, at: 0, rate: 0, hold: 12 }` is a valid `Reading`. `holdEndOf` divides by the rate and gives Infinity (-Infinity for a hold below the value, NaN for one equal to it), and `readingAt` takes the smaller of the hold and the value as if the reading were counting down, so a hold of 8 shows 8 forever. `nextReading` never makes one, so the type should allow `hold` only on a moving reading.
- evidence: read
- severity: low
- size: design
- cause: `hold` and a rate of 0 are independent fields though they cannot go together
- confidence: sure

## `ClockSpec` accepts `keep` and `keepEvery` without a `mix` and ignores them
- where: packages/clock/src/types.ts:49 (ClockSpec)
- scenario: `createClock({ duration: 1000, keep: 200 })` type-checks and validates `keep`, but with no `mix` there is no history, so the clock seeks anywhere and the bound has no effect. Both fields mean something only beside `mix`, so they belong in a variant that has one.
- evidence: read
- severity: low
- size: design
- cause: options of one variant declared on every spec
- confidence: sure

## Files read

packages/clock/src/clock.ts
packages/clock/src/hold.ts
packages/clock/src/index.ts
packages/clock/src/pbt.fixture.ts
packages/clock/src/place.ts
packages/clock/src/react.ts
packages/clock/src/reading.ts
packages/clock/src/registry.ts
packages/clock/src/run.ts
packages/clock/src/speeds.ts
packages/clock/src/sync.ts
packages/clock/src/types.ts
packages/clock/src/useClockLoop.ts
packages/clock/src/validate.ts

<!-- done: 12 findings, files read: 14 -->

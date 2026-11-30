## A recorded position drops a loop set since the declaration, so a reopened clock lands in the wrong pass or ended
- where: packages/clock/src/clock.ts:10 (clockPosition), packages/clock/src/clock.ts:294 (createClock)
- scenario: declared `{ duration: 1000, loop: false }`; a transport toggles `clock.loop = true` (labkit's TrialTransport does, and `declare` keeps such a toggle on purpose); the clock plays to elapsed 3400 (pass 3). labkit records `clockPosition(clock, 1000, 0)` → `{ elapsed: 3400, rate: 1 }`, with no loop. Reopening calls `createClock(spec, at)`, which takes `loop` from `spec` (false, span 1000) and clamps `at.elapsed` to 1000: the clock reopens ended at the end of pass 0, not in pass 3 at 400, and the loop toggle is gone. `ClockPosition` records `duration` and `origin` when they differ from the declaration, but not `loop`, though a loop write changes the span the same way.
- evidence: read (clockPosition has no loop field; createClock line `const loop = spec.loop ?? false`; labkit useLabClocks.ts:35 / useTrialClockSetup.ts:151 record via clockPosition on every subscribe, loop changes included)
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: ClockPosition omits loop
- confidence: likely

## A change made by a listener during `sync` is wiped by the same sync
- where: packages/clock/src/clock.ts:191 (syncTo)
- scenario: `syncTo` emits `subs` mid-sync (a ramp settling inside `advance`, the run reaching its end or start). A listener that reacts by changing the clock (e.g. on settle sets `clock.duration`, or calls `override`/`declare` — anything that sets `changed` without moving `elapsed` off `before`) calls `change()`, which sets `changed` and `wakeFired`. syncTo then sets `run.changed = false; run.wakeFired = false` and `slept = isInert(run)`, so that change gets no `onFrame` (the frames emit is gated on `elapsed !== before || wasChanged`, `wasChanged` read before the emit) and the mix is not followed for it. Worse, a seek made from the ramp-settled emit happens before `run.elapsed += moved`, so the frame's move is added on top of the seek target.
- evidence: read
- severity: low
- size: function
- cause: change flags reset after emits instead of before
- confidence: likely

## `duration =` and `declare`/`override` answer an endless → finite change differently on a looping clock
- where: packages/clock/src/clock.ts:96 (setDuration), packages/clock/src/clock.ts:136 (applyRun)
- scenario: `createClock({ loop: true, rate: 1 })` (no duration), played to elapsed 10500. `clock.duration = 1000` takes the non-finite branch: span stays Infinity, `elapsed` stays 10500 → pass 10, phase 0.5. `handle.override({ duration: 1000 })` or `declare({ duration: 1000, loop: true })` instead takes `{ pass: 0, into: 10500 }` and `placeIn` clamps it to the end of pass 0 → elapsed 1000, phase 1. Same change, two outcomes, depending on which path sets the duration.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: function
- cause: two placement rules for the same transition
- confidence: sure

## `phase` is not 1 once a run with a fractional loop is over, as its doc says
- where: packages/clock/src/place.ts:10 (placeOf); doc at packages/clock/src/types.ts:56
- scenario: `createClock({ duration: 1000, loop: 2.5, start: 'end' })` → `clock.ended` is true and `clock.phase` is 0.5 (`passes - last`). `Clock.phase` is documented "1 once the run is over". A consumer drawing a progress bar from `phase` or testing `phase === 1` for "done" sees half.
- evidence: read
- severity: low
- fix: packages/clock/src/types.ts or packages/clock/src/place.ts
- size: line
- cause: doc and code disagree on ended phase
- confidence: sure

## `reset` opens a numeric `start` past the declared run at that time once the run is made endless
- where: packages/clock/src/clock.ts:330 (createClock's `opening`)
- scenario: `createClock({ duration: 1000, start: 5000 })` opens at 1000 (clamped to the run). A transport toggles `clock.loop = true` (span becomes Infinity); `reset()` now calls `clamp(run, 5000)` → elapsed 5000, pass 5, rather than where the clock opened. With `start: Infinity` (clamped fine at creation on a finite run), `reset()` after the run is made endless sets `elapsed = Infinity`, which every later seek then refuses. `'end'` was given `declaredEnd` for exactly this case; a numeric start was not.
- evidence: read
- severity: low
- size: line
- cause: opening clamps to the current span, not the declared one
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

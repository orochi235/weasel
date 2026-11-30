## clockPosition drops a loop set since the declaration, so a reopened run is clamped to the declared span
- where: packages/clock/src/clock.ts:10 (clockPosition)
- scenario: spec `{ duration: 1000, loop: false }`; a transport toggles `clock.loop = true` (which `declare` deliberately keeps) and the clock plays to elapsed 5300 (pass 5). `clockPosition` records `{ elapsed: 5300, rate: 1 }`, with no loop. `createClock(spec, at)` opens with `loop: false`, span 1000, and clamps elapsed to 1000: the reopened run stands ended at pass 0, still at rate 1, instead of pass 5 at 300 ms. Duration and origin changed since the declaration are recorded for this reason; loop is the one runtime change the record drops.
- evidence: read (the ClockPosition type has no loop field; createClock reads its loop only from `spec.loop`)
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: loop missing from ClockPosition
- confidence: likely

## A clock out of sight stays stalled when its target element is replaced while the loop sleeps
- where: packages/clock/src/useClockLoop.ts:83 (useClockLoop frame callback), packages/clock/src/useClockLoop.ts:98 (IntersectionObserver callback)
- scenario: a playing clock is registered with a ref target. The element scrolls out of view, so every frame rebases it, `live` stays false and the loop sleeps. The clock's `wakeFired` is still true because it never synced, so `onWake` does not fire again. The component then remounts its element (a key change, or a tab switch that brings it back into view). The new element is observed only by `syncObserved`, which runs only in a frame. The old element is already reported as out of view, so the observer gets no new entry and nothing requests a frame. The clock stays frozen, though visibly on screen, until an unrelated clock wakes the loop.
- evidence: read
- severity: low
- size: function
- cause: target set re-observed only inside a frame
- confidence: likely

## `Clock.phase` is documented as 1 once the run is over, but a fractional loop ends below 1
- where: packages/clock/src/types.ts:55 (Clock.phase doc), packages/clock/src/place.ts:10 (placeOf)
- scenario: `createClock({ duration: 1000, loop: 2.5, rate: 1 })` played to its end has `ended` true, `pass` 2 and `phase` 0.5 (`passes - last`). The doc says `phase` is "1 once the run is over", so a caller that tests `phase === 1` for "finished" never sees one. `clockPosition`'s `phase === 1 && !ended` is unaffected.
- evidence: read
- severity: low
- fix: packages/clock/src/types.ts
- size: line
- cause: doc predates fractional loops
- confidence: sure

## A clock reopened from a position with `start: 'end'` on an endless declaration opens, then throws at Reset
- where: packages/clock/src/clock.ts:353 (createClock, reset via opening)
- scenario: `createClock({ start: 'end' }, { elapsed: 0, rate: 0 })`: with `at` given, `opening()` is never called, so creation succeeds. `handle.reset()` then calls `opening()`, which throws "a run that never ends has no 'end' to start at". Without `at`, the same spec throws at creation, and `declare` refuses such a declaration. So the two ways of opening the same spec give different answers, and the failure surfaces later, at Reset.
- evidence: read
- severity: low
- size: line
- cause: opening validated only when no position is given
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

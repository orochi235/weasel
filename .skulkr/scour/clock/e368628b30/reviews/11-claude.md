# Findings: clock

## An endless run given a duration lands in different places by `declare` and by a `duration` write
- where: packages/clock/src/clock.ts:142 (applyRun), packages/clock/src/clock.ts:105 (setDuration)
- scenario: a clock declared with no `duration`, `loop: true` (or `loop: 3`), playing at rate 1 reaches elapsed 5000; its content's length (1000 ms) becomes known. `clock.duration = 1000` keeps elapsed 5000 (clamped to the span: pass 5 of the endless loop, or 3000/ended for `loop: 3`). `handle.declare({ duration: 1000, loop: true })` takes `finite = false`, so `{ pass: 0, into: 5000 }`, and `placeIn(run, 0, 5000)` clamps into pass 0: elapsed 1000, edge set, standing at pass 0's end. The same transition (endless → finite) is answered two ways depending on which API the host uses; one of them throws away four passes of played time.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: function
- cause: infinite→finite branch in applyRun forces pass 0, setDuration clamps elapsed
- confidence: sure

## The clock loop never wakes for a target element replaced while its clock was out of sight
- where: packages/clock/src/useClockLoop.ts:84 (useClockLoop frame callback), packages/clock/src/useClockLoop.ts:105 (IntersectionObserver callback)
- scenario: a playing clock registered with a target ref scrolls out of view; the frame callback sees `outOfSight`, rebases it and, with no other live clock, does not `loop.request()`, so the loop sleeps. The element is then unmounted or replaced (virtualized list, conditional render inside the still-mounted registering component; the doc invites "a ref filled later"), and the new element is in view. Nothing requests a frame: the old element was already reported `false`, the new one is only observed by `syncObserved`, which runs inside a frame, and the clock made no change, so `onWake` does not fire and the registry did not change. The clock stays frozen until some unrelated wake. It should resume once its target is visible or unresolved (which counts as seen).
- evidence: read
- severity: medium
- fix: packages/clock/src/useClockLoop.ts
- size: function
- cause: target resolution only re-read inside frames, which stop when everything is out of sight
- confidence: likely

## `holdPosition` rebuilds a pass end as `pass * duration + within`, which can round past the pass line
- where: packages/clock/src/hold.ts:89 (elapsedOn)
- scenario: a position recorded under another duration at a pass end (or late in a pass) is held on a clock with a non-integer duration (e.g. 1000/3, 0.1). `pass * clock.duration + clock.duration` need not equal `(pass + 1) * clock.duration`, which is the product `placeOf` tests for the edge, so the seek's `'end'` does not take and the clock reads as the next pass at phase ~0 rather than this pass's end; a sum one ulp below a line does the reverse. `placeIn` in clock.ts handles exactly this rounding (snapping to `line`), but `elapsedOn` does not share it, and `pending()` still reports null since `clock.elapsed === target`.
- evidence: read
- severity: low
- fix: packages/clock/src/hold.ts, packages/clock/src/clock.ts
- size: function
- cause: second, unsnapped copy of pass+within placement
- confidence: likely

## `holdPosition` reads a record with no `duration` as recorded under the clock's current duration
- where: packages/clock/src/hold.ts:74 (elapsedOn)
- scenario: `clockPosition` omits `duration` when the clock ran at its *declared* duration. If the clock has since been redeclared with another duration (a trial's spec edited, then an old snapshot loaded), `from = at.duration ?? clock.duration` takes the new duration, hits the `from === clock.duration` shortcut and seeks to the raw `at.elapsed`, so the clock lands in a different pass and shown time instead of keeping its pass as `holdPosition`'s doc promises for "a position recorded under another duration".
- evidence: read
- severity: low
- fix: packages/clock/src/hold.ts, packages/clock/src/clock.ts
- size: design
- cause: record omits the declared duration it was relative to
- confidence: likely

## `Clock.phase` is documented as 1 once the run is over, but a fractional loop ends at its fraction
- where: packages/clock/src/types.ts:59 (Clock.phase), packages/clock/src/place.ts:10 (placeOf)
- scenario: `loop: 2.5`, duration 1000, played to its end (elapsed 2500): `placeOf` returns `{ pass: 2, phase: 0.5 }`, while the doc says phase is 1 once the run is over. A caller testing `phase === 1` for "finished" (as `clockPosition` itself tests `phase === 1` for a pass end) never sees it.
- evidence: read
- severity: low
- fix: packages/clock/src/types.ts
- size: line
- cause: doc written before fractional loops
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

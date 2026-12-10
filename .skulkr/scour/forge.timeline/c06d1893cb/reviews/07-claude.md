## `useTimeline().setLoop` reads a loop count differently from a declared `loop`, and throws on NaN
- where: packages/forge/src/timeline/moves.ts:46 (ownMoves.setLoop), packages/forge/src/timeline/context.ts:117 (useTimeline actions.setLoop)
- scenario: a story declares `timeline: { duration, loop: 0 }`. `clockSpecOf`/`loopOf` treat a count that isn't positive as the default, so the clock loops forever. The same story calling `setLoop(0)` (or `-1`) hands the raw value to `clock.loop`. There `passesOf` reads it as `Math.max(1, …)`, so it plays one pass and stops. The same value gives two different answers depending on the path. `setLoop(NaN)` throws a RangeError from `checkLoop` inside the story's handler, while `setRate` silently ignores a bad value (`validRate`) and a declared NaN loop falls back to endless. setLoop should go through the same `loopOf` normalization as the declaration.
- evidence: read (clockSpec.ts loopOf; clock/src/validate.ts checkLoop; clock/src/place.ts passesOf)
- severity: medium
- fix: packages/forge/src/timeline/clockSpec.ts, packages/forge/src/timeline/context.ts
- size: line
- cause: setLoop skips the loopOf normalization
- confidence: sure

## A `setRate` made outside a lab outlives a re-declared `rate`
- where: packages/forge/src/timeline/moves.ts:30 (ownMoves.speed)
- scenario: a story with its own clock (index page, frame, story test) calls `setRate(3)`, which puts 3 in the module-level `speeds` WeakMap. Its config then changes `timeline.rate` to 2, and `useOwnClock` redeclares the clock with `speed: 2`. `speed()` still answers 3 from the WeakMap, so `play()` runs at 3 and `useTimeline().rate` reports 3. The declaration is ignored for as long as the clock lives, because nothing clears the entry on `declare`.
- evidence: read
- severity: low
- fix: packages/forge/src/timeline/moves.ts, packages/forge/src/timeline/StoryClock.tsx
- size: function
- cause: speed cache not invalidated on declare
- confidence: likely

## A URL `t` still waiting for its span is dropped when the trial's clock handle is replaced
- where: packages/forge/src/timeline/RoutePlayhead.tsx:51 (PlayheadSync effect)
- scenario: the URL names `t=8` and the span is still shorter, so the hold is pending and `toUrl` leaves the URL alone. If `useTrialClockHandle(trialId)` then resolves to a new handle for the same trial and route (a re-registration), the effect reruns. `appliedRef.current === route`, so `fromUrl` is skipped and the new clock never gets the hold. The rerun's `toUrl()` then overwrites the URL with the new clock's time, or clears `t`, and the requested time is lost. The release in the effect cleanup should reset `appliedRef` while the hold is still pending.
- evidence: read
- severity: low
- size: function
- cause: applied flag set per route, not per pending request
- confidence: likely

## A function `timeline` whose result isn't a spec throws in render
- where: packages/forge/src/timeline/declare.ts:13 (timelineOf)
- scenario: the object form is checked by `isSpec`, so anything else declares no timeline. The function form's return value is never checked. `timeline: (c) => c.animated ? { duration: 1000 } : null` hands `null` to `WithStoryClock`, and `clockSpecOf(null)` throws a TypeError on `spec.duration` during render. One input is validated on one path and not on the other.
- evidence: read
- severity: low
- fix: packages/forge/src/timeline/declare.ts, packages/forge/src/timeline/StoryClock.tsx
- size: line
- cause: function result not run through isSpec
- confidence: likely

## Files read
packages/forge/src/timeline/Playhead.stories.tsx
packages/forge/src/timeline/RoutePlayhead.tsx
packages/forge/src/timeline/StoryClock.tsx
packages/forge/src/timeline/clockSpec.ts
packages/forge/src/timeline/context.ts
packages/forge/src/timeline/declare.ts
packages/forge/src/timeline/moves.ts
packages/forge/src/timeline/playheadUrl.ts
packages/forge/src/timeline/shown.ts
packages/forge/src/timeline/transport.css
packages/forge/src/timeline/types.ts
packages/forge/src/timeline/workshopHarness.tsx

<!-- done: 4 findings, files read: 12 -->

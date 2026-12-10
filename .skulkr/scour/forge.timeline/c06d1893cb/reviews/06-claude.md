## `useTimeline().setLoop` passes the loop straight to the clock, so it disagrees with the declared loop's normalization and can throw
- where: packages/forge/src/timeline/moves.ts:47 (ownMoves.setLoop); packages/forge/src/timeline/context.ts:117 (useTimeline actions.setLoop)
- scenario: a story declares `timeline: { duration, loop: 0 }`, and `clockSpecOf`'s `loopOf` reads that as endless. If the story calls `setLoop(0)` (or `-1`), the clock gets `0`, and `passesOf` (`Math.max(1, …)`) turns that into one pass, so the same value plays once instead of looping. `setLoop(NaN)`, for example from a parsed input, goes to `checkLoop` and throws a RangeError inside the story's handler. `setRate` filters bad input through `validRate` and `setSpan` normalizes through `spanOverrideOf`; only `setLoop` takes raw input. It should go through the same `loopOf` rule that `clockSpecOf` uses.
- evidence: read (clock.ts `set loop` → `checkLoop` rejects only NaN; place.ts `passesOf` clamps to 1)
- severity: medium
- fix: packages/forge/src/timeline/clockSpec.ts, packages/forge/src/timeline/context.ts
- size: line
- cause: loop normalization exists only on the declare path
- confidence: sure

## The speed a story sets through `ownMoves` outlives a redeclared `rate`
- where: packages/forge/src/timeline/moves.ts:28 (ownMoves.speed / setSpeed, `speeds` WeakMap)
- scenario: a story's timeline is `(c) => ({ duration: 4000, rate: c.rate })` and runs with no transport (an index page or a frame). The story calls `setRate(2)`, which stores 2 in `speeds`. Later the knob moves `rate` to 3, and `useOwnClock` redeclares the clock with speed 3. `speed()` still returns the stored 2 first, so `play()` runs at 2 and `useTimeline().rate` reports 2, against the new declaration. The clock's `speed` and the WeakMap give two answers to "what speed does a pause return to", and nothing clears the WeakMap entry when the clock is declared again.
- evidence: read
- severity: low
- fix: packages/forge/src/timeline/moves.ts, packages/forge/src/timeline/StoryClock.tsx
- size: function
- cause: second store for speed that declare does not reset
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

<!-- done: 2 findings, files read: 12 -->

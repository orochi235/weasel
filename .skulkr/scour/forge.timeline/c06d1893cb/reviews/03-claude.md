## `setLoop` skips the loop normalization a declared `loop` gets, so `0`/negative loop counts mean opposite things on the two paths, and NaN throws
- where: packages/forge/src/timeline/context.ts:123 (useTimeline `setLoop`), packages/forge/src/timeline/moves.ts:46 (ownMoves.setLoop)
- scenario: `timeline: { loop: 0 }` (or `-1`) goes through `loopOf` and loops endlessly (non-positive counts fall back to `true`). A story calling `useTimeline().setLoop(0)` hands `0` straight to `clock.loop`, where `passesOf` clamps it to one pass, so it plays once and stops. `setLoop(NaN)` throws a RangeError out of `checkLoop` into the story's handler, while a declared `loop: NaN` falls back to endless. `setRate` validates its argument before it moves anything; `setLoop` does not.
- evidence: read (clockSpec.ts `loopOf`, clock/src/place.ts `passesOf`, clock/src/validate.ts `checkLoop`)
- severity: medium
- fix: packages/forge/src/timeline/clockSpec.ts, packages/forge/src/timeline/context.ts
- size: line
- cause: `loopOf` not exported or reused for runtime moves
- confidence: sure

## A hashchange makes the trial seek to the URL's rounded ms when it is paused at a fractional time
- where: packages/forge/src/timeline/RoutePlayhead.tsx:31 (PlayheadSync `fromUrl`)
- scenario: The user plays, then pauses at shown time 1234.567. `toUrl` writes `t=1.235` (`formatSeconds` rounds to ms). A later hashchange on the same route (back/forward, or an edit to another param in the address bar) runs `fromUrl`. `t` is 1235, and `t === shownTime(clock)` compares it with the unrounded 1234.567, so the check fails. A new hold then seeks the playhead 0.433 ms and re-pauses it, even though nothing about `t` changed. It should treat a `t` equal to the formatted shown time as met.
- evidence: read
- severity: low
- fix: packages/forge/src/timeline/RoutePlayhead.tsx, packages/forge/src/timeline/playheadUrl.ts
- size: line
- cause: comparison against unrounded time while URL holds rounded ms
- confidence: likely

## A timeline function that returns no spec throws in a lab, but quietly declares no clock in a frame or index
- where: packages/forge/src/timeline/declare.ts:13 (timelineOf), packages/forge/src/timeline/clockSpec.ts:17 (clockSpecOf)
- scenario: A story writes `timeline: (config) => config.animated ? { duration: 2000 } : undefined`. `timelineOf` passes the function's result through unchecked. In a lab, `documentInstrument`'s `clockSpecOf(timeline(...))` reads `undefined.duration` and throws. In `WithStoryClock`, `useOwnClock(undefined)` makes no clock and the story renders without one. That contradicts `lengthOf`'s doc ("a timeline can never throw") and `timelineOf`'s own rule that anything not a spec declares none. The function variant should run its result through `isSpec` and return null otherwise, and callers should handle null.
- evidence: read (shell/documentInstrument.tsx:62)
- severity: low
- fix: packages/forge/src/timeline/declare.ts, packages/forge/src/shell/documentInstrument.tsx, packages/forge/src/timeline/StoryClock.tsx
- size: function
- cause: function result not validated
- confidence: likely

## A speed set through `setRate` outside a transport outlives a redeclared `rate`
- where: packages/forge/src/timeline/moves.ts:29 (ownMoves `speed`)
- scenario: The story has its own clock (index page or frame). It calls `setRate(2)`, so `speeds` stores 2 for that clock. Later the timeline's `rate` changes with config (say to 3), and `useOwnClock` calls `declare`, which sets `clock.speed` to 3. But `speed()` reads `speeds.get(clock)` first, so `useTimeline().rate` keeps reporting 2 and `play()` plays at 2. The declared speed is never seen again while that clock lives.
- evidence: read
- severity: low
- fix: packages/forge/src/timeline/moves.ts, packages/forge/src/timeline/StoryClock.tsx
- size: function
- cause: side-table speed never cleared on declare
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

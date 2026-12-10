# forge.timeline findings

## `setLoop` passes the loop raw while a declared loop is normalized, so the same value means two things
- where: packages/forge/src/timeline/moves.ts:47 (ownMoves.setLoop); packages/forge/src/timeline/context.ts:117 (useTimeline setLoop)
- scenario: a story declaring `timeline: { duration, loop: 0 }` gets `loopOf(0)` → `true`, endless. The same story calling `useTimeline().setLoop(0)` writes `clock.loop = 0`, which the clock reads as `passesOf(0)` = 1 pass, so it plays once. `setLoop(NaN)` throws `RangeError` from `checkLoop`, where a declared `loop: NaN` stands as endless ("so a timeline can never throw"). `setRate` is guarded by `validRate`; `setLoop` has no guard.
- evidence: read (clockSpec.ts `loopOf`, clock/src/validate.ts `checkLoop`, clock/src/place.ts `passesOf`)
- severity: low
- fix: packages/forge/src/timeline/clockSpec.ts, packages/forge/src/timeline/context.ts
- size: line
- cause: loop normalization applied only on the declare path
- confidence: sure

## A story's `setRate` permanently overrides the declared rate on a clock no transport works
- where: packages/forge/src/timeline/moves.ts:29 (ownMoves.speed / setSpeed)
- scenario: outside a lab (`OwnClock`), a story whose `timeline` is a function of config (`rate: config.rate`) calls `setRate(2)` once. Later the config changes to `rate: 3`; `useOwnClock` redeclares and `clock.speed` becomes 3, but `speeds` (module WeakMap) still holds 2, so `useTimeline().rate` reports 2 and `play()` runs at 2. Nothing clears the entry on `declare`, so the declared rate never takes effect again for that clock.
- evidence: read
- severity: low
- size: function
- cause: two sources of truth for the pause-return speed (WeakMap vs clock.speed)
- confidence: likely

## `setSpan` without `start` drops a declared lead-in to 0
- where: packages/forge/src/timeline/clockSpec.ts:27 (spanOverrideOf)
- scenario: a story declared `{ start: -1000, duration: 3000 }` learns its length at runtime and calls `setSpan({ duration: 5000 })`. `startOf(undefined)` gives `origin: 0`, so the override moves the origin to 0 and the lead-in vanishes, although `ClockHandle.override` takes a partial span and would keep the declared origin if `origin` were omitted.
- evidence: read (clock.ts `override` merges over `declared`)
- severity: low
- size: line
- cause: absent start filled with 0 instead of left to the declaration
- confidence: likely

## A hash change to the same route with no `t` leaves the playhead where it was and writes the old `t` back
- where: packages/forge/src/timeline/RoutePlayhead.tsx:31 (PlayheadSync fromUrl / onHashChange)
- scenario: paused at 2 s with `t=2` in the URL, the user goes Back to an entry of the same story with no `t`. `fromUrl` reads null, releases the hold and returns without moving the clock; `onHashChange` then calls `toUrl` with `held` reset, which writes `t=2` back into the entry. The URL that named the span's start is rewritten to the old time instead of the clock going to the start (`holdAt(handle, null)` exists for exactly this).
- evidence: read
- severity: low
- size: line
- cause: absent `t` treated as "no request" rather than "start"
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

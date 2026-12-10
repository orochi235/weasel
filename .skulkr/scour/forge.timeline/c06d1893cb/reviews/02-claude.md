## `useTimeline().setLoop` passes the value to the clock unnormalized, so 0 or a negative count plays one pass where the same value declared loops endlessly, and NaN throws
- where: packages/forge/src/timeline/context.ts:120 (useTimeline, `setLoop` action); packages/forge/src/timeline/moves.ts:46 (ownMoves.setLoop)
- scenario: a story declares `timeline: { duration: 3000, loop: 0 }`. `clockSpecOf`'s `loopOf` reads that as "neither boolean nor positive count" and gives `true`, so the clock loops endlessly. The same story calling `useTimeline().setLoop(0)`, or `setLoop(-1)`, writes 0 straight to `clock.loop`. `passesOf` in packages/clock/src/place.ts clamps it to 1, so the clock plays a single pass and stops. `setLoop(NaN)`, for example from a number field that has been cleared, reaches `checkLoop` and throws a RangeError out of the story's handler. `setRate` beside it is guarded (`validRate`), and the declared path is normalized, so the same value gets two answers. The lab path (`touching(own.seek)` / `touching(own.setLoop)`) goes through the same unguarded `ownMoves.setLoop`.
- evidence: read (clockSpec.ts `loopOf`; clock.ts `set loop` → `checkLoop`, which throws only on NaN; place.ts `passesOf = Math.max(1, …)`)
- severity: low
- fix: packages/forge/src/timeline/clockSpec.ts, packages/forge/src/timeline/context.ts
- size: line
- cause: runtime setLoop skips the `loopOf` normalization that the declared spec gets
- confidence: sure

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

<!-- done: 1 findings, files read: 12 -->

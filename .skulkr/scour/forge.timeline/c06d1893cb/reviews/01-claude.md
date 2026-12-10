## `useTimeline().setLoop` skips the loop normalization the declared timeline gets: NaN throws, 0 or negative means one pass instead of endless
- where: packages/forge/src/timeline/context.ts:119 (useTimeline, `setLoop` action); packages/forge/src/timeline/moves.ts:46 (ownMoves.setLoop)
- scenario: a story calls `setLoop(NaN)`, for example a loop count parsed from an empty input. `ownMoves.setLoop` assigns `clock.loop = NaN`, and the clock's setter calls `checkLoop`, which throws `RangeError("a clock's loop is a count of passes, not NaN")` (packages/clock/src/clock.ts:164, validate.ts:38) inside an event handler. `setLoop(0)` or `setLoop(-2)` passes `checkLoop`, and `passesOf` clamps it to 1, so the clock plays one pass. The same values declared through `timeline: { loop: 0 }` go through `loopOf` (clockSpec.ts:11), which turns anything other than a boolean or a positive count into `true`, endless. So one input gets two answers depending on the path, and one path throws. The setter beside it, `setRate`, drops invalid values with `validRate`, so `setLoop` should normalize or drop the same way.
- evidence: read
- severity: medium
- fix: packages/forge/src/timeline/context.ts, packages/forge/src/timeline/clockSpec.ts (export `loopOf` or a validity test)
- size: line
- cause: unvalidated setter input; loop rule defined only in clockSpec
- confidence: sure

## `setSpan` without `start` resets the origin to 0 instead of keeping the declared start
- where: packages/forge/src/timeline/clockSpec.ts:27 (spanOverrideOf)
- scenario: the `LeadInOnce` story declares `{ start: -1000, duration: 3000 }`, then calls `setSpan({ duration: 5000 })` once it learns its real length. `SpanOverride.start` is optional, but `spanOverrideOf` always sends `origin: startOf(undefined)`, which is 0. `handle.override` replaces only the fields it is given ("where it gives them", clock types.ts:134), so passing an explicit 0 drops the lead-in. Leaving `start` out should keep the declared start, which is what the clock's override contract offers.
- evidence: read
- severity: low
- fix: packages/forge/src/timeline/clockSpec.ts
- size: line
- cause: default applied where omission should pass through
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

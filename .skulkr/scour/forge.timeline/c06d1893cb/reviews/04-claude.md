## A story's seek or setLoop marks the trial's clock as worked by hand even when it changes nothing, which cancels the transport's auto-replay
- where: packages/forge/src/timeline/context.ts:83 (usePlayMoves, `touching`)
- scenario: a story inside a lab trial whose transport has `replay` set keeps a knob in sync from an effect, e.g. `useEffect(() => timeline.setLoop(config.loop), [config.loop])`, or calls `seek(time)` with the time it already stands at. forge's `touching` calls `control.touch()` unconditionally, before the move, so `hold.touched` turns true even though rate, elapsed and pass are unchanged. `TrialTransport`'s replay effect (packages/labkit/src/clock/TrialTransport.tsx:49) bails on `touched`, so the trial never replays again. labkit's own `touching` (packages/labkit/src/clock/useTransportControl.ts:26-33) touches only when rate, elapsed, pass or the hold actually changed, so one question ("did this move work the clock?") gets two answers. The fix is to compare before and after as labkit does (and include `clock.loop` for setLoop).
- evidence: read
- severity: medium
- fix: packages/forge/src/timeline/context.ts
- size: function
- cause: unconditional touch, not change-gated
- confidence: likely

## `useTimeline().setLoop` does not normalize its value the way a declared `loop` is, so 0 or a negative count means one pass at runtime but endless in a spec, and NaN throws
- where: packages/forge/src/timeline/context.ts:117 (useTimeline `actions.setLoop`); packages/forge/src/timeline/moves.ts:46 (ownMoves.setLoop)
- scenario: `timeline: { duration: 1000, loop: 0 }` runs endless, because `loopOf` in clockSpec.ts turns any non-positive count into `true`. `setLoop(0)` from the story goes straight to `clock.loop = 0`, and `passesOf` clamps that to 1 pass, so it plays once and stops. `setLoop(NaN)` (a NaN-valued number knob, say) throws a RangeError from `checkLoop` inside an event handler. Its sibling moves guard their input: `setRate` drops an invalid rate (`validRate`), `seekInPass` reads NaN as the pass start, and `setSpan` goes through `spanOverrideOf`. setLoop should run through the same `loopOf` rule (export it from clockSpec.ts).
- evidence: read
- severity: low
- fix: packages/forge/src/timeline/context.ts, packages/forge/src/timeline/clockSpec.ts
- size: line
- cause: loop validation lives only on the declare path
- confidence: sure

## Outside a lab, one `setRate` call pins the clock's speed for good, so a later change to the declared `rate` is ignored
- where: packages/forge/src/timeline/moves.ts:28 (ownMoves.speed, `speeds` WeakMap)
- scenario: a story with no transport (an index page, a frame) declares `timeline: (c) => ({ duration: 2000, rate: c.speed })` and calls `setRate(2)` once. `speeds.set(clock, 2)` is never cleared. When the config later changes `rate` to 0.5, `useOwnClock` redeclares the clock so `clock.speed` becomes 0.5, but `speed()` still returns 2 from the WeakMap. `play()` runs at 2 and `useTimeline().rate` reports 2. The declare path and the setRate path each claim to own the resting speed, and the map always wins.
- evidence: read
- severity: low
- fix: packages/forge/src/timeline/moves.ts, packages/forge/src/timeline/StoryClock.tsx
- size: function
- cause: override never cleared on redeclare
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

<!-- done: 3 findings, files read: 12 -->

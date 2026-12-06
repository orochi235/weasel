# Findings: animator.engine_5

## `cancelAll` called from an `onCancel` drives the schedule's `awake`/`waiting` counters negative, so later animations stall after one frame
- where: packages/animator/src/engine/table.ts:165 (retire), packages/animator/src/engine/table.ts:259 (cancelEvery)
- scenario: animation A (non-idle, e.g. a tween) is canceled by handle or interrupted by key; its `onCancel` calls `animator.cancelAll()`. `retire` has put A in `retiring` before running `onCancel`, so `cancelEvery` skips A, then `clear()` runs `schedule.clear()`, which sets `awake = 0` and `waiting = 0` and empties `every`/`wakes`. Back in `retire`, `remove(a)` → `schedule.remove(a)` does `awake -= 1` (A is not idle) and, since `every.delete(a)` is now false, `waiting -= 1`. Both counters end at -1. The next single non-idle animation registered brings `awake` to 0, so `table.awake` is false: `frame.ts:144` never asks for a second frame and the animation freezes after its first tick (core.ts pacing reads the same flag). `waiting` at -1 also disables the unmount tripwire sweep in `frame.ts:78` for waiting animations. The same happens through `retireThrown` → `retire(..., true)` when the thrown animation's `onCancel` calls `cancelAll`. Should: A, already off the schedule after `clear()`, is not removed from it a second time (e.g. `retire` checks `animations.get(id) === a` after `onCancel`, or `schedule.remove` is a no-op for a row it no longer holds).
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts, packages/animator/src/engine/schedule.ts
- size: function
- cause: double removal after clear; schedule counters not membership-checked
- confidence: sure

## A tween with `ms: Infinity` started at its end (a backward-running loop) starts at an infinite clock and never plays or ends
- where: packages/animator/src/engine/tweenAnimation.ts:50 (startTween, `startAt`)
- scenario: inside a timeline or loop played backward, `ctx.atEnd()` is true and a tween is started with `ms: Infinity` (which `checkTweenMs` allows, "Infinity never does [finish]"). `startAt` is `Math.max(Infinity, 0) = Infinity` and the voice is cued `atEnd`. Its clock is `Infinity + (elapsed - anchor) * rate`, which stays Infinity running backward, so it never reaches 0 to end; in `tick`, `t = Math.min(1, Infinity / Infinity)` is NaN and `progress` answers NaN. `AnimationContext.atEnd`'s own doc (context.ts:70) says "One with no end starts at its start all the same", which this path does not do. Should: start at 0 (and cue `atEnd: false`) when `ms` is not finite.
- evidence: read
- severity: low
- size: line
- cause: no finite check before using ms as the end
- confidence: likely

## Files read
packages/animator/src/engine/rewinds.ts
packages/animator/src/engine/roster.ts
packages/animator/src/engine/schedule.ts
packages/animator/src/engine/springVoices.ts
packages/animator/src/engine/table.ts
packages/animator/src/engine/tweenAnimation.ts
packages/animator/src/engine/wakes.ts

<!-- done: 2 findings, files read: 7 -->

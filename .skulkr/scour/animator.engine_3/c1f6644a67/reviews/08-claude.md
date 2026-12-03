## A forward take-back started inside a loop run backward seeds its tween continuation at its end, so the run snaps to its destination
- where: packages/animator/src/engine/handoff/takeBack.ts:51 (continueOnMainThread)
- scenario: a compositor tween runs forward on an element target (scale 1). A `loop` whose own rate is negative (`supervisor.rate() < 0`) starts its previous pass through `supervisor.starting(true, …)` (loop.ts:79), and that pass's factory starts an adding tween or a hold on the same target. `startOffsetTween`/`openHold` call `s.handoff.release()` while `ctx.atEnd()` is still true. `carryOn` works out `backward = false` from the run's own time scale, so `continueOnMainThread` takes the forward branch and calls `startOffsetTween` with no `starting(false, …)` around it. The continuation then reads `atEnd() === true`: it sets `seed.startAt = left` and starts its path at u = 1. The target jumps to the run's destination, and the continuation ends on its next tick instead of covering the remaining `left` ms. The backward branch already pins `atEnd` with `ctx.starting(true, …)`. The forward branch needs `ctx.starting(false, …)` to match.
- evidence: read (offsetTween.ts:36,82 reads `ctx.atEnd()`; loop.ts:64-79 sets it from the loop's own rate, not the table direction that `carryOn` uses)
- severity: low
- fix: packages/animator/src/engine/handoff/takeBack.ts
- size: line
- cause: ambient atEnd not reset for forward continuation
- confidence: likely

## After a compositor spring is taken back while playing backward, `setTarget` and `setVelocity` do nothing
- where: packages/animator/src/engine/handoff/start.ts:153 (handOffPhysics setTarget / setVelocity)
- scenario: a spring handed to the compositor runs under a negative time scale (or a table playing backward). Something takes it back: a hold or an adding animation on the target. `continueOnMainThread` returns a plain tween handle for the backward case (takeBack.ts:63), and that becomes `run.child`. Later, `handle.setTarget(x)` reaches `child.setTarget?.(next)` and `child.setVelocity?.(v)`. A tween handle has neither method, so both calls are dropped without any error. The same spring on the main thread retargets at any time scale (offsetPhysics.ts:164-194). The caller's retarget is lost, and the spring settles where it was going before.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/handoff/takeBack.ts, packages/animator/src/engine/handoff/start.ts
- size: function
- cause: backward continuation is a tween, not physics
- confidence: likely

## Files read
packages/animator/src/engine/handoff/start.ts
packages/animator/src/engine/handoff/takeBack.ts
packages/animator/src/engine/handoff/testing/fakeAnimate.ts
packages/animator/src/engine/holdAnimation.ts
packages/animator/src/engine/holdRows.ts
packages/animator/src/engine/holdStore.ts
packages/animator/src/engine/holds.ts

<!-- done: 2 findings, files read: 7 -->

## A handed-off spring's setTarget and setVelocity are silently dropped once it has been taken back while playing backward
- where: packages/animator/src/engine/handoff/start.ts:161 (handOffPhysics, setTarget / setVelocity)
- scenario: a spring with `compositor: 'prefer'` runs on the compositor; the animator's time scale goes negative (played backward), and something takes the run back to the main thread (a `hold` on the target calls `handoff.release()`). `continueOnMainThread` (takeBack.ts:61) continues it backward as a `startOffsetTween`, so `run.child` is a plain tween handle. The handle's `setTarget(next)` then does `child.setTarget?.(next); return;`: the call is a no-op and nothing is thrown. A spring that never left the main thread (offsetPhysics.ts:164) retargets fine in the same state. So the same call gets two answers depending on whether the spring was handed off. Going forward, the child is a physics handle and the call works.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/handoff/start.ts, packages/animator/src/engine/handoff/takeBack.ts
- size: function
- cause: backward continuation is a tween without physics handle methods
- confidence: likely

## Files read
packages/animator/src/engine/handoff/start.ts
packages/animator/src/engine/handoff/takeBack.ts
packages/animator/src/engine/handoff/testing/fakeAnimate.ts
packages/animator/src/engine/holdAnimation.ts
packages/animator/src/engine/holdRows.ts
packages/animator/src/engine/holdStore.ts
packages/animator/src/engine/holds.ts

<!-- done: 1 findings, files read: 7 -->

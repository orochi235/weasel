## A compositor run stays one frame out of place after an outside clock reverses at the same speed
- where: packages/animator/src/engine/core.ts:136 (follow)
- scenario: a handed-off tween plays under `follow(t, 1, wall)` frames; the outside clock then turns and runs backward at the same speed (`follow(t - 16, -1, wall + 16)`). `pacing.follow` sets `outside.wall` to the new frame's wall first, then `driveTo` flips the drive, and `table.turn` → `rerate` → the run's `onRate` → `hs.place` places the browser animation at the clock it read *before* this frame advances `elapsed`, against this frame's wall. So the browser shows the run's clock as of the previous frame at the current wall time, one frame's `dt` off. After the frame, `handoffs.frame` sees no change: `pace` is `|timeScale|·|rate|`, so it is still 1 after the flip, and `elapsed` grew by `|dt|` at the predicted pace, so the drift check passes and nothing re-places the run. The run on the compositor stays `dt` (~16 ms) away from what the animator's clock says until something else re-places it. It should be placed after the frame's clock has advanced, or the turn should mark the handoffs stale.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/core.ts, packages/animator/src/engine/handoff/handoffs.ts
- size: line
- cause: placing happens before the frame's clock advances, and the drift check can't see a sign flip
- confidence: likely

## `ctx.afterFrame` called during a frame's after-ticks or its refold is stranded when nothing else is awake
- where: packages/animator/src/engine/core.ts:116 (ctx.afterFrame)
- scenario: `afterFrame` asks for a frame only when no frame is running, on the assumption that the running one will run `cb`. But `frame.tick` drains `afterTicks` with `splice(0)` before running the callbacks, and at the end asks for another frame only when `table.awake`. Suppose a quiet (deferred) spring's `setTarget`/`setVelocity` runs from inside an after-ticks callback, such as a supervisor `onFrame`, or from the refold. Its `waits.moved()` calls `ctx.afterFrame` (offsetPhysics.ts:43), which pushes the callback for the next frame and asks for none. If every remaining animation is idle or deferred, no frame comes, the landing check never runs, and the spring stays deferred to its old `landsIn` instead of being re-deferred for its new motion. The frame should ask for another frame whenever `afterTicks` is non-empty when it finishes.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/frame.ts
- size: line
- cause: callbacks queued mid-frame rely on `table.awake` to get a frame
- confidence: likely

## Files read
packages/animator/src/engine/core.ts
packages/animator/src/engine/decay.ts
packages/animator/src/engine/frame.ts
packages/animator/src/engine/handoff/eligible.ts
packages/animator/src/engine/handoff/handoffs.ts
packages/animator/src/engine/handoff/motion.ts
packages/animator/src/engine/handoff/run.ts

<!-- done: 2 findings, files read: 7 -->

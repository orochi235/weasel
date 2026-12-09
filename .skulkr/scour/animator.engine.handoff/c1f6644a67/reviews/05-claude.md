# Findings: animator.engine_2

## A compositor run turned by an outside clock reversing is placed one frame behind, and stays there
- where: packages/animator/src/engine/core.ts:135 (follow → driveTo), packages/animator/src/engine/handoff/handoffs.ts:57 (place)
- scenario: a timeline drives the animator through `follow(t, rate, wall)` with a tween handed to the compositor; the outside clock reverses while moving at its stated rate (scrub direction change at steady speed). `follow` sets `outside.wall` to the new frame's wall time (`pacing.follow`), then `driveTo` → `table.turn` → `rerate` → `seed.onRate` → `hs.place(placed)` before `frame.tick` has advanced `clock.elapsed`. `place` reads `clockOf(a)` at the old elapsed but `host.wall()` at the new wall, so `startTime = wall_new - own_old / rate` puts the browser animation one frame's worth of travel (|Δt|·rate) behind the animator's own clock. After the frame, `handoffs.frame()` only re-places when the global clock drifted from its prediction or `pace` changed, neither of which a reversal at constant |rate| causes (`place` does not call `mark`). The element shows a value a frame off from `handoff.read()`/`local()` until some unrelated re-place.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/core.ts
- size: function
- cause: turn placed with new wall and stale elapsed
- confidence: likely

## A callback queued with `afterFrame` late in a frame waits for an unrelated frame when nothing is awake
- where: packages/animator/src/engine/frame.ts:131 (tick), packages/animator/src/engine/core.ts:115 (ctx.afterFrame)
- scenario: `ctx.afterFrame(cb)` pushes `cb` and asks for a frame only when no frame is framing. `frame.tick` runs `afterTicks.splice(0)` once; a callback pushed after that point but still while `framing` is true (from an `afterTicks` callback itself, e.g. a supervisor `onFrame` that moves a target whose quiet physics calls `moved()` → `ctx.afterFrame`, or from `host.refold()`) is left in `afterTicks`, and the frame's end asks for another frame only when `table.awake`. With only idle animations left (a quiet coast, a compositor run, a supervisor that just finished), the callback — e.g. offsetPhysics' `land()` / `defer(id, landsIn())` — never runs until something else asks for a frame, so the physics does not land on time.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/frame.ts
- size: line
- cause: frame end ignores pending afterTicks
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

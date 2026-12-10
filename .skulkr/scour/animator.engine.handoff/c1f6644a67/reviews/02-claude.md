## A compositor coast or spring stops at 60 s where the main-thread run keeps going, and with `decay`'s defaults almost every coast reaches that cap
- where: packages/animator/src/engine/handoff/motion.ts:118 (physicsMotion), packages/animator/src/engine/handoff/motion.ts:83 (LONGEST_MS)
- scenario: `animator.decay({ target: elementTarget, velocity: 500, compositor: 'auto' })` with the default friction 0.95 and threshold 0.5 gives damping c = -ln 0.95 ≈ 0.0513/s, so the coast needs (1/c)·ln(500/0.5) ≈ 135 s to slow below the threshold. `physicsMotion` caps `ms` at `LONGEST_MS` (60 000), so the browser animation ends at 60 s while the element is still moving at about 500·0.95^60 ≈ 23 units/s. `endCommit` then commits `m.at(60000)`, about 450 units short of where the run would have stopped. The same call on the main thread (`compositor: 'off'`, or any refusal) has no such cap (`offsetPhysics`/blits contain no 60 s limit), so it coasts the full distance and stops smoothly. With the defaults, any starting speed above 0.5·e^(60c) ≈ 11 units/s hits the cap. A spring with low damping hits it too: its destination is committed, so letGo shows the destination, and the element jumps from `at(60000)` to `to`. The doc says the compositor run "ends where the animator's would", but it does not.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/handoff/motion.ts, packages/animator/src/engine/handoff/start.ts
- size: function
- cause: compositor-only duration cap that the main-thread physics does not share
- confidence: sure

## A run taken back while playing backward cancels its browser animation without writing an inline value, so the committed destination can flash for a frame
- where: packages/animator/src/engine/handoff/run.ts:138 (release)
- scenario: A compositor tween or spring is playing backward (negative `setTimeScale`, or an outside clock driving the animator backward). Between frames, from an event handler, the caller runs `animator.hold(...)`, `target.commit(...)` or a new main-thread tween on the same target. Each of these calls `s.handoff.release()`. `release` calls `letGo(null)`, which cancels the browser animation and writes nothing. `continueOnMainThread` only commits `at(local)` when going forward (`if (!backward) target.commit(at(local))`). The backward child is an offset tween over the committed destination and first shows at the next frame. Until then the element shows its inline style, which is the committed destination (`committing(s, o.to, …)` set it when the run started), not the value the run had reached. The element jumps to the destination and back. The forward path does not flash, because `commit` shows the value while `live === 0`. The backward path should write `motion.at(local)` inline the way `letGo(value)` does on the other exits.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/handoff/run.ts
- size: line
- cause: letGo(null) on the release path, with no write when going backward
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

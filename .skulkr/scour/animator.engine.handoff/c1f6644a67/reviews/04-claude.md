# Findings: animator.engine_2

## A compositor run re-placed by a direction turn in `follow` lags its clock by that frame's step, and nothing re-places it
- where: packages/animator/src/engine/core.ts:155 (follow → driveTo before frame.tick)
- scenario: an outside clock drives the animator through `follow(t, rate, wall)` while a run on an element target is handed to the compositor (`compositor: 'auto'`). The clock turns from forward to backward, for example a timeline played in reverse at rate -1. `pacing.follow` sets `outside.wall` to this frame's wall time first. `driveTo` then calls `table.turn`, which rebases every clock at the *previous* frame's `elapsed` and calls `rerate` → `seed.onRate` → `hs.place(placed)`. `place` therefore pins the browser animation so that it reads `own_old` at `wall_new`. The frame then advances `elapsed` by `|t - frameT|`, and the animator's own clock for the run moves to `own_old - dt`. Afterward, `handoffs.frame()` sees no pace change, because `pace` uses `|rate|` and `|timeScale|`. Its predicted `elapsed` also matches, since `elapsed` only goes forward. So `placeAll` never runs, and for the rest of the run the browser animation sits one frame's step (about 16 ms of its own clock at 60 Hz) away from where the animator's clock says it is. That offset also shows when the run ends, because `seed.tick` ends it on the animator's clock. Expected: a turn places the run at this frame's clock reading, for example by turning after the frame's `elapsed` advances or by marking handoffs stale so `frame()` re-places them. The error stays hidden on a large seek, because there the drift check fires, and only lasts on steady reverse play.
- evidence: read (core.ts follow, table.ts turn/rerate, schedule.ts turn/rebase, run.ts onRate, handoffs.ts place/frame)
- severity: low
- fix: packages/animator/src/engine/core.ts, packages/animator/src/engine/handoff/handoffs.ts
- size: line
- cause: placement taken mid-frame against the previous frame's clock while the wall time is already current
- confidence: likely

## Files read
packages/animator/src/engine/core.ts
packages/animator/src/engine/decay.ts
packages/animator/src/engine/frame.ts
packages/animator/src/engine/handoff/eligible.ts
packages/animator/src/engine/handoff/handoffs.ts
packages/animator/src/engine/handoff/motion.ts
packages/animator/src/engine/handoff/run.ts

<!-- done: 1 findings, files read: 7 -->

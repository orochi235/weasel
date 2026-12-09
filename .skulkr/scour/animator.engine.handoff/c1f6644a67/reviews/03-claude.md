# Findings: animator.engine_2

## A coast handed to the compositor stops dead at 60 s, short of where the main-thread coast stops, for ordinary decays
- where: packages/animator/src/engine/handoff/motion.ts:118 (physicsMotion)
- scenario: `animator.decay({ target: elementTarget, velocity: 1000, compositor: 'auto' })` with the default friction 0.95 gives c = -ln 0.95 ≈ 0.0513, so the closed-form rest time is (1000/0.0513)·ln(1000/0.5) ≈ 148 s. `ms` is capped at `LONGEST_MS` (60 s). The run lands at `at(60000)`, and `endCommit` in start.ts commits that point. At that moment the coast is still moving at about 10.8 units/s, with about 210 units of travel left. Any default-friction decay faster than about 10.8 units/s reaches the cap. The main-thread coast (physicsAnimation.ts:90) has no cap and keeps going until speed < threshold. So the same call ends at a different place and time depending on `compositor`, and it ends with a visible stop mid-motion. The docstring says "It ends where the animator's would". The cap's comment covers a ringing spring, which lands on `to`. A coast has no `to` to land on.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/handoff/motion.ts
- size: function
- cause: rest cap meant for springs also applied to coasts
- confidence: sure

## Before the first frame `tick`, `wall()` takes the host's `now()` as document-timeline time, so the first handoff on a custom-clock host is placed seconds off
- where: packages/animator/src/engine/core.ts:240 (createPacing, host.wall)
- scenario: The host's `now()` is not on the document timeline (`CoreHost.now` only has to match the frame loop's clock, e.g. a host clock starting at 0). The animator has never ticked, so `toWall` is still 0. A compositor tween starts: `seedClock` sets `frameT = now()` (≈0), and `wall()` returns `frameT + 0`. `handoffs.place` then sets `startTime = wall() - own/rate` ≈ 0, while `document.timeline.currentTime` is e.g. 5000. The browser animation jumps straight to its end (`fill: 'both'`) and `onfinish` fires at once. The run is shown at its destination until the first real `tick` sets `toWall` and `handoffs.frame` sees the drift and places it again. It should be placed at its start. The same stale-offset reading happens whenever `toWall` comes from a much older frame and the host clock has since drifted from the wall.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/core.ts
- size: function
- cause: wall offset only learned from a ticked frame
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

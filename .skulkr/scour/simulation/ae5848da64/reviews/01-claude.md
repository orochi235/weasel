# Findings: simulation

## A clock-driven simulation runs every owed step in one frame, with no cap, so a clock that jumps forward hangs the page
- where: packages/simulation/src/useSteps.ts:52 (useSteps, the `clock.onFrame` handler)
- scenario: a simulation on `opts.clock` is kept warm (`alphaTarget(0.3)` during a drag, so it never settles). One of these then lands in a single frame: a seekable clock is `seek`ed forward by a minute, or the main thread stalls for a few seconds while the tab stays visible (clock.ts:106 syncs to the full timestamp and caps nothing). `owed.owed(elapsed, step)` then returns elapsed/stepMs steps: 3,600 for one minute at 1000/60, and each one is a full force pass over every node, all inside one `onFrame` callback. That frame takes longer still, the next frame owes more steps, and the page locks up. What should happen: a frame runs a bounded number of steps and forgives the rest, the way the visibility gate forgives time spent hidden. The docs ask callers to declare the clock `seekable: false`, but nothing enforces that, and the stall case happens on a non-seekable clock too.
- evidence: read
- severity: medium
- fix: packages/simulation/src/useSteps.ts, packages/simulation/src/clockSteps.ts
- size: function
- cause: unbounded catch-up on owed steps
- confidence: likely

## Files read
packages/simulation/src/clockSteps.ts
packages/simulation/src/createSimulation.ts
packages/simulation/src/index.ts
packages/simulation/src/pbt.fixture.ts
packages/simulation/src/react.ts
packages/simulation/src/types.ts
packages/simulation/src/useSimulation.ts
packages/simulation/src/useSteps.ts

<!-- done: 1 findings, files read: 8 -->

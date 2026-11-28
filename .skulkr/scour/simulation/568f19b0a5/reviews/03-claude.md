## Clock-driven stepping runs every owed step in one frame with no cap, so a warm simulation on a fast or jumping clock freezes the page
- where: packages/simulation/src/useSteps.ts:51 (useSteps, clock.onFrame handler)
- scenario: a simulation kept warm (`alphaTarget(0.3)` during a drag, so `step()` never answers false) on a clock whose time jumps far in one frame: a seekable clock seeked forward (`seek(1e7)` → ~600 000 steps at the default 1000/60 ms), a large `rate`, or a small `ClockSpec.step` (0.01 ms → ~1 600 steps per 16 ms frame at rate 1). `owed()` returns the whole count, and the loop runs every step, forces included, synchronously in that frame. The only exit is `running.current` going false, which a warm simulation never does. The page hangs for seconds to forever. It should cap the steps a frame runs (and drop or carry the rest), as fixed-step loops normally do. A cooling simulation is bounded only because it settles in about 300 steps.
- evidence: read
- severity: medium
- fix: packages/simulation/src/useSteps.ts, packages/simulation/src/clockSteps.ts
- size: function
- cause: no per-frame step budget
- confidence: likely

## `setForces` with the same array, after pushing a force into it, never initializes the new force
- where: packages/simulation/src/createSimulation.ts:126 (setForces)
- scenario: `const forces = [forceManyBody()]; createSimulation({ nodes, forces })`, then `forces.push(forceLink(links)); sim.setForces(forces)`. `old` and `next` are the same array, so `old.includes(f)` is true for the pushed force, and its `initialize` is never called. A d3 `forceLink` that is never initialized has no `nodes` or `strengths`, so it throws or writes NaN on the first tick (and `finiteOr0` turns that into 0, so nodes snap to 0). The simulation holds the caller's array by reference (`forces = opts.forces`), so editing it in place and handing it back is an easy call order. It should initialize against a snapshot of the old list, not the live array.
- evidence: read
- severity: low
- fix: packages/simulation/src/createSimulation.ts (copy `opts.forces` / `next` on store, or snapshot `old`)
- size: line
- cause: aliased array compared with itself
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

<!-- done: 2 findings, files read: 8 -->

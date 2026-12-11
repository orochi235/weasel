## A clock-driven simulation pays every owed step in one frame with no cap, so a step slower than the clock's `step` spirals into a frozen page
- where: packages/simulation/src/useSteps.ts:52 (useSteps, the `clock.onFrame` handler)
- scenario: `useSimulation({ nodes, forces, clock })` with a layout whose `tick()` costs 25 ms (a few thousand nodes under `forceManyBody`) on a clock of the default 1000/60 ms step. Each frame owes `elapsed / stepMs` steps (`createClockSteps().owed`), and `syncTo` in packages/clock/src/clock.ts:86 advances `elapsed` by the full host time between syncs with no ceiling. Frame 1 pays 1 step (25 ms), so frame 2 owes ~2 (50 ms), frame 3 ~3–4, and so on: the work per frame grows without bound and the main thread locks. The same happens after one long task (a 2 s GC or layout stall owes 120 steps at once), or when a seekable clock shared with other content is seeked forward by minutes (thousands of synchronous steps). The frame-loop path steps once a frame and degrades to slow motion instead, so the two modes answer "what a slow frame does" differently. Expected: a per-frame cap on steps paid (dropping or carrying the rest), as fixed-step loops conventionally do.
- evidence: read
- severity: medium
- fix: packages/simulation/src/useSteps.ts, packages/simulation/src/clockSteps.ts
- size: function
- cause: unbounded fixed-step catch-up
- confidence: likely

## A node with no position is primed to (0, 0), not d3's phyllotaxis placement, so every unplaced node starts coincident
- where: packages/simulation/src/createSimulation.ts:103 (prime)
- scenario: nodes passed without `x`/`y` (JS callers, nodes built from data with `x: NaN`, the usual d3 idiom of handing over bare `{ id }` objects). d3-force's `initializeNodes` lays such nodes out on a phyllotaxis spiral (radius `10·√(0.5+i)`); here every one is set to 0 on each axis. All nodes then start at the same point, so the layout depends entirely on the forces' random jiggle to separate them: the result differs from d3's for the same input, isn't reproducible without a seeded `random`, and forces that do not jiggle (`forceX`/`forceY`/`forceCenter`, a custom force) never separate them. The types claim d3 contract compatibility ("Matches d3-force's node shape exactly").
- evidence: read
- severity: low
- size: function
- cause: missing d3 initial placement
- confidence: sure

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

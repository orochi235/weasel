## Nodes with no position are all primed to the origin, not placed as d3 places them
- where: packages/simulation/src/createSimulation.ts:96 (prime)
- scenario: a d3-style caller passes nodes whose `x`/`y` are NaN (the case the docstring says it treats "as in d3"), e.g. `data.map(d => ({ ...d, x: NaN, y: NaN }))` with `forceLink` + `forceManyBody`. d3-force's `initializeNodes` puts each such node on a phyllotaxis spiral (`initialRadius * sqrt(0.5 + i)`, angle `i * π(3 − √5)`), so the layout starts spread out and is deterministic. Here every one is set to 0, so all nodes start coincident: the first ticks are driven by each force's `jiggle(random)`, the layout depends on `random` (non-reproducible with the default `Math.random`), and it differs from the d3 layout the module claims to drop in for. The same holds at 3 dimensions for `z`.
- evidence: read
- severity: medium
- fix: packages/simulation/src/createSimulation.ts
- size: function
- cause: missing-position default diverges from d3's initializeNodes
- confidence: likely

## A pinned node is not moved to its pin before the first tick
- where: packages/simulation/src/createSimulation.ts:96 (prime)
- scenario: a node is created with `fx: 200, fy: 100` and no position (or a stale one). d3-force's `initializeNodes` sets `x = fx`, `y = fy` before any force runs, so forces' `initialize` and the first tick read the pinned position. Here `prime` leaves `x`/`y` at 0 (or wherever they were) and only `integrate` moves the node to its pin, after the first tick's forces have already acted on every neighbor as if the pinned node sat at the origin: links and many-body forces give the other nodes a one-tick kick toward the wrong place.
- evidence: read
- severity: low
- fix: packages/simulation/src/createSimulation.ts
- size: line
- cause: pins not applied in prime, as d3's initializeNodes does
- confidence: likely

## With no valid step, a clock that went back still steps once
- where: packages/simulation/src/clockSteps.ts:22 (createClockSteps / owed)
- scenario: a clock with `step: 16` has paid 3 steps from base 0 (last step boundary 48) and last reported elapsed 50; the clock's step then becomes 0 (or another non-positive span) and the next frame reports elapsed 49, i.e. time went back. `moved` compares 49 against the last step boundary 48, not the last elapsed seen (50), so it answers true and one step is taken for a backward move, contrary to "time the clock goes back owes no steps".
- evidence: read
- severity: low
- fix: packages/simulation/src/clockSteps.ts
- size: function
- cause: compares against last step boundary rather than last observed elapsed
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

<!-- done: 3 findings, files read: 8 -->

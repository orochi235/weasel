# Findings: simulation

## `stop()` called from `onTick` does not stop the frame loop; the simulation runs on to settle
- where: packages/simulation/src/useSteps.ts:35 (frameLoop callback), packages/simulation/src/useSimulation.ts:44 (step)
- scenario: no `clock`; a consumer calls `sim.stop()` inside `onTick` (e.g. stop once a node reaches a spot). `stop` runs `frameLoop.cancel()`, which clears a request that does not exist yet because the frame is still running. `step()` then returns true: it checks only `mountedRef`, never `runningRef`, and alpha is still above `alphaMin`. So the callback calls `loop.request()` and the next frame is scheduled. Every later frame steps too, and `onTick` keeps firing until alpha settles. `RunningSimulation.stop` says "Cancel the RAF loop". The clock path handles the same call correctly: its `running.current` guard ends the loop.
- evidence: read (useVisibleRaf.ts:164–173: `cancel` clears `pendingRef` and `request` sets it again)
- severity: medium
- fix: packages/simulation/src/useSimulation.ts
- size: line
- cause: step's continue answer ignores runningRef
- confidence: sure

## A clock stepping at exactly `step` ms owes 0 and 2 steps on alternate frames because of float floor
- where: packages/simulation/src/clockSteps.ts:33 (owed)
- scenario: a clock with no `step` uses `DEFAULT_STEP_MS = 1000/60 = 16.666666666666668`. A clock whose elapsed reaches k·(1000/60) by summing frame deltas, or lands on round values like 50 ms, often comes out a hair under k·stepMs (50 / 16.666666666666668 = 2.9999999999999996). `Math.floor` then owes k−1, and the next frame owes 2. The simulation stutters 1,0,2 instead of stepping once a frame, which is the steady pace the default is meant to match. The fix is an epsilon before the floor, or rounding `due` when it is within 1e-9 of an integer.
- evidence: read (arithmetic checked by hand, not run)
- severity: low
- fix: packages/simulation/src/clockSteps.ts
- size: line
- cause: floor of an inexact quotient
- confidence: likely

## A node whose position is NaN is not primed, so the first tick's forces read NaN
- where: packages/simulation/src/createSimulation.ts:101 (prime)
- scenario: a node `{ x: NaN, y: NaN }`, which d3-force treats as unplaced and seeds in its phyllotaxis arrangement. `prime` fills a position only when it is `== null`, so NaN stays. During the first tick, `forceLink` and `forceManyBody` compute from NaN coordinates. `integrate` then zeroes the NaN velocity and position, so every such node collapses onto the origin. d3 instead spreads them out, and its forces see finite values. Nodes built from data with a missing coordinate, parsed to NaN, hit this.
- evidence: read
- severity: low
- size: line
- cause: prime tests null, not non-finite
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

<!-- done: 3 findings, files read: 8 -->

## `stop()` called from `onTick` on the frame loop is undone by the same frame
- where: packages/simulation/src/useSimulation.ts:45 (step), packages/simulation/src/useSteps.ts:36 (frame callback)
- scenario: no `clock`; a host calls `sim.stop()` inside `onTick` (e.g. stop after N ticks, or stop when a drag ends). `stop` sets `runningRef=false` and calls `frameLoop.cancel()` (clears `pendingRef`), but `step()` then returns true because it checks only mount and alpha, so the frame callback calls `loop.request()` and the loop keeps stepping forever while `runningRef` says stopped. The clock path stops correctly (its loop checks `running.current`), so the two paths answer the same call differently. It should stay stopped.
- evidence: read (useVisibleRaf/scheduledFrame clear `pendingRef` before running the frame and accept a `request()` from inside it)
- severity: medium
- fix: packages/simulation/src/useSimulation.ts
- size: line
- cause: step's continue answer ignores runningRef
- confidence: sure

## The clock path runs every owed step in one frame with no cap
- where: packages/simulation/src/useSteps.ts:50 (clock.onFrame handler)
- scenario: the clock's elapsed jumps forward a lot in one frame (a seek forward on a seekable clock, a high rate, a small `clock.step`, a long stall), and the simulation is held warm (`alphaTarget` ≥ `alphaMin`, as during a drag) so it never settles. `owed` returns elapsed/step steps (an hour forward at 1000/60 ms is 216,000) and the loop runs all of them, `onTick` included, synchronously inside one frame, freezing the page. A cap per frame (dropping the rest by rebasing) would bound it.
- evidence: read
- severity: low
- fix: packages/simulation/src/useSteps.ts, packages/simulation/src/clockSteps.ts
- size: function
- cause: unbounded catch-up loop
- confidence: likely

## `stop()` then `restart()` inside one clock frame still runs the rest of that frame's owed steps after rebasing
- where: packages/simulation/src/useSteps.ts:52 (onFrame loop) and :59 (start)
- scenario: on a clock, a host calls `stop()` and then `restart()` from `onTick` (or from `onEnd`'s handler after a stop). `start` sees `running` false and rebases to the current elapsed, forgiving the time up to now, but the loop's `n` was computed before the rebase and `running` is true again, so the remaining `n - i` steps still run. That time is then paid twice: it was forgiven and also stepped. Running should either drop the remaining steps after a rebase or skip the rebase.
- evidence: read
- severity: low
- size: line
- cause: owed count captured before a rebase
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

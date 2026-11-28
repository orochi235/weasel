## `stop()` called from `onTick` does not stop a simulation on its own frame loop
- where: packages/simulation/src/useSteps.ts:37 (useSteps frame callback), packages/simulation/src/useSimulation.ts:44 (step)
- scenario: no `clock`; the consumer's `onTick` calls `sim.stop()` (e.g. stop once a node reaches a target, or after N ticks). `stop()` runs `frameLoop.cancel()` (pending false), then `step()` returns true because it only checks alpha, so the frame callback runs `loop.request()` and schedules the next frame. The simulation keeps running even though `runningRef` is false. On a `clock`, the same call stops it: the onFrame loop checks `running.current`. So the two paths give different answers to the same decision. Expected: the run stops on both paths.
- evidence: read (scheduledFrame.ts:116-121 clears pending before the frame runs; a request made inside the frame re-arms it)
- severity: medium
- fix: packages/simulation/src/useSimulation.ts
- size: line
- cause: step's return ignores a stop made during the step
- confidence: sure

## A looping clock drops up to a frame's worth of steps at every pass boundary
- where: packages/simulation/src/clockSteps.ts:33 (owed), packages/simulation/src/useSteps.ts:51
- scenario: a `clock` with `loop: true` (or a pass count) and a short duration, e.g. 1000 ms. At each wrap, `elapsed` falls from about 995 to about 8. `owed` treats that as time going back: it rebases at 8 and returns 0. The roughly 13 ms spanning the wrap owes no step, so the simulation loses about one step per pass and runs slower than `1 step per step ms` over a long run. `onFrame` hands over `pass`, but useSteps ignores it. Expected: time played forward across a wrap still owes its steps.
- evidence: read
- severity: low
- fix: packages/simulation/src/useSteps.ts, packages/simulation/src/clockSteps.ts
- size: function
- cause: per-pass elapsed is read as absolute time
- confidence: likely

## A node with a NaN position or velocity is not primed, unlike d3-force
- where: packages/simulation/src/createSimulation.ts:96 (prime)
- scenario: a JS consumer passes nodes in d3's "unplaced" form, `{ x: NaN, y: NaN }`, or deserialized `vx: NaN`. `prime` fills only `== null` fields. d3's `initializeNodes` tests `isNaN`: it places such nodes on its phyllotaxis spiral and zeroes their velocity. Here the first force pass sees NaN, and `integrate`'s `finiteOr0` then snaps every such node to exactly 0, so they all coincide at the origin. The prime docstring says it is there to keep the first tick free of NaN, and it does not do that for these nodes.
- evidence: read
- severity: low
- size: line
- cause: `== null` check where d3 uses isNaN
- confidence: likely

## Changing `clock` no longer restarts a stopped simulation, contradicting the ruling in docs/unruled.md
- where: packages/simulation/src/useSimulation.ts:38 (runningRef), packages/simulation/src/useSimulation.ts:71 (layout effect)
- scenario: docs/unruled.md:1079-1080 (2026-10-28) rules that "changing `clock` restarts a `stop()`ped simulation like a remount". The code now gates `steps.start()` on `runningRef`, and its comment says a new clock "carries this over rather than starting a simulation that was left stopped". So the record and the code give two answers. A reader planning against the ruling expects a clock swap to resume a stopped run, and it does not.
- evidence: read
- severity: low
- fix: docs/unruled.md
- size: line
- cause: ruling not updated when behavior changed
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

<!-- done: 4 findings, files read: 8 -->

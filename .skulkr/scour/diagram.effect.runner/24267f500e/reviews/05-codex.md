## A seek changes the runner snapshot without notifying subscribers
- where: packages/diagram/src/effect/runner/runner.ts:223 (seekAt)
- scenario: Seek from 0 to 3 while an asynchronous evaluator is still running. Reading state immediately gives time 3, but a subscribed time display keeps its old snapshot until a run publishes. If the evaluator stays pending, the display never acknowledges the seek. The same silent change occurs on frames that only advance time while work is pending.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: time updates bypass the state emitter
- confidence: sure

## Dropping a step pass can abort an evaluator after the last reachable stage
- where: packages/diagram/src/effect/runner/pass.ts:108 (advance)
- scenario: Step through a decision until the last stage of its chosen branch has run, with a sink on the untaken branch later in the order. Reset after that step. The sink has no input and can never evaluate, but its queue entry keeps the pass unfinished and reset aborts the signal handed to the completed evaluators. The same reset does not abort them if the untaken sink sorts before the chosen one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pass completion counts skipped stages until another step
- confidence: sure

## Filling a preview slot removes its resize tracking
- where: packages/diagram/src/effect/run.ts:82 (paintRun)
- scenario: Show a preview in a node-graph stage and resize the stage in a DiagramView. The empty slot data from slotData has a bodyRow index, which bodyFollower uses to lay the child out at the new size. Replacing the entire data object with the image removes that index, so the populated slot keeps its old pose while the other rows follow the resize.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: image data replaces row metadata
- confidence: sure

## A wire can become a preview image with preview slots disabled
- where: packages/diagram/src/effect/run.ts:82 (paintRun)
- scenario: Give a wire the explicit id `load/preview:out` from a stage named `load` with output `out`. Leave showPreviews off on nodeGraph, while the runner makes previews as it does by default. With no slot there is no id conflict, so the wire keeps that id, and paintRun replaces its connector data with an image instead of leaving the wire intact.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview updates match ids without checking spec role
- confidence: sure

## A stale wire to a missing port can prevent unrelated valid output from running
- where: packages/diagram/src/effect/runner/order.ts:20 (runOrder)
- scenario: A source A feeds B, and a saved document also contains an old return wire from B to an input removed from A. The look omits the malformed return wire and checkPipeline reports its missing port, but runOrder still treats A and B as a cycle and neither runs. The valid source and its downstream stage should keep running.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/pass.ts
- size: design
- cause: execution graph accepts wires without checking port endpoints
- confidence: sure

## A late evaluator result still starts preview work after cancellation
- where: packages/diagram/src/effect/runner/pass.ts:95 (evaluate)
- scenario: Reset a runner while an asynchronous image evaluator is awaiting a bitmap. When it returns, the abandoned pass records ownership, invokes show and starts preview generation, then checks the abort signal. The old task holds up the next run on the serial queue for the entire preview, even though the result can only be discarded. If a preview rejects, it is treated as cancellation, but successful previews can also update a createPass snapshot even though its step rejects.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: abort is checked after preview work and snapshot publication
- confidence: sure

## A queued seek can publish an older result after the newest seek
- where: packages/diagram/src/effect/runner/runner.ts:162 (runQueue.latest)
- scenario: While a slow run is in flight, call seek(1), run(), and seek(2). The second seek updates the time read by the already queued seek, which runs at 2. The explicit run queued between the seeks then runs at its captured time 1. Once idle, state.time is 2 and the displayed result was evaluated at 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coalescing crosses intervening explicit tasks
- confidence: sure

## A batched React clear can leave previews from a skipped run retained
- where: packages/diagram/src/effect/runner/previews.ts:52 (publishedPreviews.drawn)
- scenario: With useEffectRunner displaying run A, batch a reset, a completed run B, and another reset before React commits. The one committed undefined run acknowledges only the first reset. The published hold for B survives indefinitely while the mounted runner stays stopped, even though B was never displayed and the display has cleared.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts, packages/diagram/src/effect/runner/useEffectRunner.ts
- size: design
- cause: a clear acknowledgement carries no reset identity
- confidence: sure

## A borrowed alias can suppress disposal of an owned value
- where: packages/diagram/src/effect/runner/pass.ts:226 (disposeOutputs)
- scenario: An evaluator exposes one resource through two ports, first as a generic value with no disposer and then as its specific kind with a disposer. Both are the same object. The first port marks it done without freeing it, and the second skips it, so a completed run leaks the resource. Reversing the port order frees it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: deduplication records values without a disposer
- confidence: sure

## Stepping onto a bypassed stage removes its dashed outline
- where: packages/diagram/src/effect/run.ts:89 (paintRun)
- scenario: Step onto an ordinary bypassed stage that received an input. Its outline becomes solid gold because the step treatment replaces the whole stroke, discarding the dash pattern that indicates the stage is switched off. The highlight should preserve the bypass indicator.
- evidence: read
- severity: low
- fix:
- size: line
- cause: step highlight replaces all stroke fields
- confidence: sure

## Files read

packages/diagram/src/effect/releaseReplaced.ts
packages/diagram/src/effect/renameClusterAction.ts
packages/diagram/src/effect/run.ts
packages/diagram/src/effect/runPorts.ts
packages/diagram/src/effect/runner/order.ts
packages/diagram/src/effect/runner/params.ts
packages/diagram/src/effect/runner/pass.ts
packages/diagram/src/effect/runner/previews.ts
packages/diagram/src/effect/runner/runPipeline.ts
packages/diagram/src/effect/runner/runner.ts

<!-- done: 9 findings, files read: 10 -->

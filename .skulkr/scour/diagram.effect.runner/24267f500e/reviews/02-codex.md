## An aborted empty pipeline resolves successfully
- where: packages/diagram/src/effect/runner/pass.ts:132 (step)
- scenario: Call runPipeline with a pre-aborted signal and an empty pipeline, or one consisting solely of a cycle. The empty queue bypasses the abort check and the call returns an empty run instead of rejecting.
- evidence: read
- severity: low
- fix:
- size: line
- cause: abort check inside queue loop
- confidence: sure

## Concurrent pass steps skip stages that are waiting for values
- where: packages/diagram/src/effect/runner/pass.ts:132 (step)
- scenario: Call step twice on a public createPass result for a source feeding a sink, before awaiting either promise. The first call yields while evaluating the source. The second removes the sink from the queue, finds no input yet, and skips it permanently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared queue consumed before preceding evaluation completes
- confidence: sure

## A disposed pass can retain outputs created after disposal
- where: packages/diagram/src/effect/runner/pass.ts:144 (dispose)
- scenario: Start a step on a public createPass result with an asynchronous image evaluator, then dispose it while the evaluator is pending. Disposal clears the currently owned values. The evaluator subsequently resolves, its new bitmap is added to the ownership list, and no cleanup occurs unless the caller disposes the pass again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disposal does not invalidate or drain pending work
- confidence: sure

## Preview failure documentation promises different downstream behavior
- where: packages/diagram/src/effect/runner/runPipeline.ts:7 (runPipeline)
- scenario: A stage returns a valid output, then that value's preview rejects. A consumer following the public runPipeline comment expects the downstream sink to stay unreached. It still evaluates because the outputs were registered before preview generation, as the preview-rejection test explicitly verifies.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/runner/types.ts
- size: line
- cause: documentation conflates evaluator and presentation errors
- confidence: sure

## Changing runner settings frees inputs while a step is still using them
- where: packages/diagram/src/effect/runner/runner.ts:71 (drop)
- scenario: Step through an image-producing stage, then start a downstream asynchronous evaluator that reads that image after awaiting. Call setPipeline, setSources, or setOptions while it waits. The runner immediately disposes the old pass and closes the input bitmap before the evaluator resumes, even though the old step has not finished.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pass disposed before its active step settles
- confidence: sure

## Reset can restart an in-flight step and publish after clearing the run
- where: packages/diagram/src/effect/runner/runner.ts:93 (stepRun)
- scenario: Start a step on an empty pipeline and reset synchronously from a microtask queued just after step(). The queued task starts first and awaits the empty pass's resolved step. Reset drops that pass and installs a fresh abort controller. The continuation retries with the fresh controller and publishes an empty run, replacing the reset state's undefined run. The same retry can happen when a nonempty pass has just finished its last stage.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale step retries using the replacement controller
- confidence: sure

## Adding a run cost can duplicate an existing scene ID
- where: packages/diagram/src/effect/run.ts:176 (costSpec)
- scenario: Build a pipeline with stages named `load` and `load/cost`, which have distinct IDs and can both appear before the first run. Once `load` reports cost or error, paintRun appends another spec with ID `load/cost`, colliding with the second stage during reconciliation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cost IDs derived without checking existing specs
- confidence: sure

## A failed preview can close a bitmap still present in the run
- where: packages/diagram/src/effect/runner/pass.ts:90 (shown)
- scenario: A custom value kind reuses a single generated thumbnail, as the constant-returning preview callbacks in runPipeline.test.ts do. An earlier stage publishes that thumbnail. A later stage records it for its first port, then another port's preview rejects. Failure cleanup closes the shared bitmap, leaving the earlier stage's published preview unusable.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/runner/types.ts
- size: design
- cause: stage-local preview cleanup assumes exclusive ownership
- confidence: sure

## Drawing an intermediate run can close a bitmap a newer run still holds
- where: packages/diagram/src/effect/runner/runner.ts:203 (drawn)
- scenario: A value kind caches image previews. Three runs publish thumbnails A, B, and A before the renderer acknowledges the middle run. Calling drawn with the middle run closes A because the middle run only uses B. The newest run is retained with a closed thumbnail.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview retention checks only the acknowledged run
- confidence: sure

## Deep acyclic pipelines can overflow cycle detection
- where: packages/diagram/src/effect/runner/order.ts:58 (cycleMembers)
- scenario: Run an imported or programmatically generated linear pipeline with several thousand stages, ordered from source to sink. Tarjan's recursive walk consumes a JavaScript stack frame per stage and throws in runtimes whose call-stack limit the chain reaches, before any evaluator executes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: graph depth mapped directly onto call-stack depth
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

<!-- done: 10 findings, files read: 10 -->

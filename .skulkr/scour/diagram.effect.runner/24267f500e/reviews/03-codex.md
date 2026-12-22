## Reset during a finishing step can repopulate the cleared runner
- where: packages/diagram/src/effect/runner/runner.ts:95 (stepRun)
- scenario: Start a step with an async preview and reset or dispose while the preview is pending. The old pass throws on abort if its step is still active, but if reset runs after pass.step has resolved and before stepRun resumes, stepRun sees the detached pass and retries with the new controller. If reset instead runs after stepRun resolves and before stepOnce resumes, stepOnce publishes the old result directly. Reset should leave the runner cleared until a new request.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: function
- cause: step retry and publication lack the queued task's abort check
- confidence: sure

## Changing pipeline settings can dispose an input while its evaluator still reads it
- where: packages/diagram/src/effect/runner/runner.ts:72 (drop)
- scenario: Step through the built-in Blur stage, then start a custom async sink that reads its input ImageBitmap after awaiting. Call setPipeline, setSources, setOptions, or reset while the sink awaits. drop immediately disposes Blur's owned bitmap, so the sink reads a closed image. Disposal should wait for the active step to settle.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: function
- cause: detached and active passes are disposed identically
- confidence: sure

## Passing a sink's many-input array to a scalar value kind breaks its preview
- where: packages/diagram/src/effect/runner/pass.ts:79 (shown)
- scenario: Connect two image outputs to a sink with one image input declared many and an evaluator that consumes the array successfully. Sink display passes the array to imageValueKinds.image instead of an individual ImageBitmap. The run cannot display the reached image values using the registered kind and can mark the successful sink as failed.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/pass.ts
- size: design
- cause: fan-in changes the value shape without changing display dispatch
- confidence: sure

## An empty pass ignores an already aborted signal
- where: packages/diagram/src/effect/runner/pass.ts:132 (step)
- scenario: Call runPipeline with an already aborted signal and an empty pipeline, or one containing only cyclic stages. runOrder leaves an empty queue, so step returns undefined and runPipeline resolves an empty run where its documented abort path should reject.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/runner/pass.ts
- size: line
- cause: abort check lives inside the queue loop
- confidence: sure

## The whole-run contract says a display failure stops downstream evaluation
- where: packages/diagram/src/effect/runner/runPipeline.ts:9 (runPipeline)
- scenario: Connect an image source to Blur and let image preview generation reject on the source. The source entry gains an error, yet evaluate has already stored its output in made so Blur still runs. EffectStageRun explicitly says downstream consumers still receive outputs in this case, while runPipeline's API comment promises the opposite.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/runner/types.ts
- size: line
- cause: stale failure propagation documentation
- confidence: sure

## Cost and error labels detach from stages inside nodeGraph clusters
- where: packages/diagram/src/effect/run.ts:167 (costSpec)
- scenario: In EffectEditor with its default nodeGraph look, group a stage into a cluster positioned away from the origin and run the pipeline. diagramScene localizes the member's stage pose into the cluster frame. costSpec computes world poses from just the stage and its own rows and anchors, excluding the containing cluster, then emits a top-level annotation at the resulting local coordinates. The cost or error belongs above the actual stage.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/run.ts
- size: function
- cause: world pose calculation omits ancestor specs
- confidence: sure

## Concurrent calls to the public pass step skip stages whose inputs are still pending
- where: packages/diagram/src/effect/runner/pass.ts:131 (step)
- scenario: Drive a createPass instance from a Step button and press twice while the first stage's async evaluator is pending. The first call shifts the source off the queue and awaits evaluation. The second shifts its dependent sink off the queue, sees no input yet, and permanently skips it. The pass should wait for the prior step or reject the overlapping call before consuming any stages.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/pass.ts
- size: function
- cause: queue advances while upstream evaluation is pending
- confidence: sure

## Disposing a public pass mid-step leaves late outputs owned by an already disposed pass
- where: packages/diagram/src/effect/runner/pass.ts:112 (evaluate)
- scenario: Start a createPass step whose evaluator asynchronously produces an ImageBitmap and call pass.dispose during component teardown before the evaluator settles. The disposal sees no new output, and the evaluator subsequently adds the bitmap to owned. It is never closed unless the caller disposes a second time.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: function
- cause: dispose has no terminal state or deferred cleanup for in-flight work
- confidence: sure

## A delayed acknowledgement of a cleared view closes previews from a newer run
- where: packages/diagram/src/effect/runner/runner.ts:200 (drawn)
- scenario: Reset, capture the cleared state for drawing, and start another run that publishes its image before the view acknowledges the cleared frame with drawn(undefined). The acknowledgement closes every published bitmap, including the current run's image, which the next render needs.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/useEffectRunner.ts
- size: design
- cause: an undefined acknowledgement carries no publication boundary
- confidence: sure

## Acknowledging an intermediate run can close a bitmap still referenced by a newer run
- where: packages/diagram/src/effect/runner/runner.ts:202 (drawn)
- scenario: A custom preview kind reuses the same bitmap for equal values without taking ownership back. Publish runs for values A, B, and A before the view acknowledges the middle run. Its acknowledgement closes the first A bitmap because the middle run shows only B. The newest run still references the same A bitmap and cannot display it.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/runner/runner.ts
- size: function
- cause: preview liveness checks only the acknowledged run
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

## A populated preview loses its body row during relayout
- where: packages/diagram/src/effect/run.ts:82 (paintRun)
- scenario: Show an image preview inside a stage, then change its title or parameter text so the stage body is laid out again. The placeholder has a bodyRow index, but the image replacement drops it. The body relayout cannot place the image in its slot and it can remain at its original offset as the other rows move.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: preview replaces all slot data
- confidence: sure

## A missing port can put working stages on a false cycle
- where: packages/diagram/src/effect/runner/order.ts:22 (runOrder)
- scenario: Load stages A and B with a valid wire from A to B and a stale wire from a removed output on B back to A. The look omits the stale wire in drawableWires, but runOrder adds it solely because both stage ids exist. Neither stage runs even though the remaining wire forms a valid chain.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/pass.ts
- size: function
- cause: dependency edges ignore port endpoints
- confidence: sure

## A wire to a deleted input causes its target to run
- where: packages/diagram/src/effect/runner/pass.ts:200 (inputsOf)
- scenario: Load a document whose source still wires to an old sink input id after the sink's input was renamed. The look omits the wire, but inputsOf delivers the source value under the old id. The sink runs and may report a missing-input error even though none of its declared inputs received anything and it should be skipped.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/order.ts
- size: function
- cause: input collection accepts undeclared destinations
- confidence: sure

## A seek or played frame changes the subscribed time without notifying subscribers
- where: packages/diagram/src/effect/runner/runner.ts:224 (seekAt)
- scenario: Start a slow evaluator, then seek or advance a played frame. Reading runner.state immediately gives the new time, but subscribe listeners and the hook's useSyncExternalStore receive no notification until a run publishes. A playhead driven by the hook holds its old position while the evaluator is pending. advance makes the same silent assignment at line 246.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: clock updates bypass state emission
- confidence: sure

## Two resets coalesced into one render leave a skipped run's bitmaps open
- where: packages/diagram/src/effect/runner/previews.ts:54 (publishedPreviews.drawn)
- scenario: With useEffectRunner, publish A, reset, publish B, then reset again before React commits the intervening snapshots. The hook acknowledges the final undefined once. The ledger releases through the first reset and retains B, which was never drawn, until another run is drawn or the runner is disposed. If the last committed run was already undefined, the effect dependency may also suppress the acknowledgement entirely.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts, packages/diagram/src/effect/runner/useEffectRunner.ts
- size: design
- cause: undefined acknowledgement carries no reset identity
- confidence: sure

## A bitmap used as both output and preview is closed before it can be drawn
- where: packages/diagram/src/effect/runner/pass.ts:224 (disposeOutputs)
- scenario: An image evaluator makes a bitmap at the requested preview size. Its kind returns that bitmap as the preview and closes image values in dispose. runPipeline retains the preview in the ledger, then disposeOutputs closes the same object before the caller receives the run. The runner's whole-run path has the same conflict with published previews.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/previews.ts, packages/diagram/src/effect/runner/types.ts
- size: design
- cause: preview retention and output disposal own the same bitmap independently
- confidence: sure

## An abandoned evaluator can still start preview work and delay the next run
- where: packages/diagram/src/effect/runner/pass.ts:95 (createOwnedPass.evaluate)
- scenario: Reset a runner while an async evaluator is making an image. The evaluator settles with its bitmap after the reset. The pass correctly takes ownership of the bitmap for cleanup, then starts show and preview callbacks even though the signal has already aborted. A slow preview delays disposal and holds the runner queue, so a new run requested after reset waits on preview work for an abandoned result.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: abort is checked after presentation callbacks
- confidence: sure

## Hiding previews leaves their GPU textures allocated
- where: packages/diagram/src/effect/releaseReplaced.ts:12 (useReleaseReplaced)
- scenario: Draw a run with image previews, then toggle showPreviews off while keeping that run on screen for its values. The scene no longer contains the preview images, but the effect only tracks the bitmap entries in run and sees no replacement. The still-referenced bitmaps keep their textures allocated until another run removes them or the view unmounts.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/EffectChart.tsx, packages/diagram/src/effect/EffectEditor.tsx
- size: function
- cause: texture tracking follows run entries instead of displayed images
- confidence: sure

## A faded off-page wire leaves its tag background at full opacity
- where: packages/diagram/src/effect/run.ts:152 (dimmed)
- scenario: In a paged node graph, take the other decision branch so that a cross-page wire fades. The wire's off-page tags are detected via their single wire dependency, and their text fades, but the tags still paint their opaque page-colored backgrounds because dimmed changes only fill and stroke.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: dimming omits the tag background paint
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

## Double-click can claim a cluster rename and then do nothing
- where: packages/diagram/src/effect/renameClusterAction.ts:32 (createRenameClusterContribution)
- scenario: Double-click with the second press just inside a cluster grip and release just outside it. The dispatcher gates double-clicks at the press, so the rename action wins, but the invoker looks up the cluster at the release and opens no field. It should rename the cluster that passed the gate.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: press used for eligibility, release used for execution
- confidence: sure

## Filling a preview slot drops its row attachment
- where: packages/diagram/src/effect/run.ts:82 (paintRun)
- scenario: Draw a run in a look with preview slots, then restack a stage body through the diagram body follower or font remeasurement. The empty slot has a bodyRow, but its filled version loses it, so the image is left at its old pose as the other rows move. A filled slot should still follow its row.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/previews.test.ts
- size: line
- cause: preview replacement discards row metadata
- confidence: sure

## Two params with the same effective key silently collapse to one evaluator value
- where: packages/diagram/src/effect/runner/params.ts:5 (paramValues)
- scenario: Use the two same-label params without ids from the positional setParam test in packages/diagram/src/effect/edit.test.ts, then edit the first control by index. The stage retains both distinct values, but the evaluator sees only the last value for that key and the first edit has no runtime effect. The runner should keep the controls addressable or reject the ambiguous declaration.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/types.ts, packages/diagram/src/effect/check.ts
- size: design
- cause: editable params can share a record key
- confidence: sure

## An abandoned step can publish a preview after disposal
- where: packages/diagram/src/effect/runner/pass.ts:100 (createOwnedPass)
- scenario: Use createPass with an async bitmap preview, save the last successful run, start another step and call dispose while its preview is pending. When the preview arrives, evaluate adds it and updates pass.run before advance notices the abort and rejects. The public pass leaves the bitmap open because it hands previews to the caller, but the caller never received a successful step for it. Abandonment should preserve the last published run and release the abandoned step's previews.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: abort checked after publishing the completed stage
- confidence: sure

## A preview that aliases an output is closed while the displayed run holds it
- where: packages/diagram/src/effect/runner/pass.ts:128 (createOwnedPass)
- scenario: Register an ImageBitmap kind whose preview returns the already correctly sized output bitmap and whose dispose closes the output. runPipeline resolves with a closed preview and a whole EffectRunner run likewise closes it before display. The preview ledger holds the bitmap, but output disposal closes it independently. The bitmap should stay open through its last preview hold.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/previews.ts
- size: design
- cause: output disposal bypasses preview ownership
- confidence: sure

## An output alias with no disposer suppresses an alias that has one
- where: packages/diagram/src/effect/runner/pass.ts:226 (disposeOutputs)
- scenario: A custom source evaluator creates an ImageBitmap and emits the same object on a generic payload output and a typed image output, with the payload port declared first. There is a disposer for image and none for payload. The payload port puts the object in done, then the image port is skipped and the bitmap never closes. Each owned object with an applicable disposer should be disposed once.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: deduplication precedes disposer lookup
- confidence: sure

## A wire with a missing port can make runnable stages cyclic
- where: packages/diagram/src/effect/runner/order.ts:23 (runOrder)
- scenario: Start with A's number output feeding B's number input. Use the documented addWire helper to add a B-to-A wire whose destination names an old input id that no longer exists. checkPipeline diagnoses the missing port, but runOrder adds the reverse dependency anyway and excludes both stages as cyclic. The valid A-to-B path should remain runnable because the reverse wire cannot carry a value.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/pass.ts
- size: function
- cause: dependency graph validates stage ids only
- confidence: sure

## A wire to a nonexistent input can trip a stage's reachability gate
- where: packages/diagram/src/effect/runner/pass.ts:201 (inputsOf)
- scenario: After an input on a sink has been renamed, supply the stale connection through addWire, which accepts an EffectWire without checking its endpoints. The upstream producer emits a value and inputsOf sets a key for the old port. The sink is evaluated with no declared input fed and can report a missing-input error where it should have been skipped. Only wires to actual inputs should count as reaching the stage.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/order.ts
- size: function
- cause: input gathering accepts undeclared destinations
- confidence: sure

## A completed step pass can abort if only unreachable stages follow it
- where: packages/diagram/src/effect/runner/pass.ts:116 (createOwnedPass)
- scenario: Step through a two-branch decision until its taken sink finishes, with the untaken sink last in run order. Change sources or drop the step pass at that point. The queue still contains the untaken sink and the evaluator signals abort, even though another step would only skip that sink and run no evaluator. A pass with no further evaluation should get the same non-aborted signal as one with an empty queue.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: queue length used as the completion test
- confidence: sure

## Batched resets can leave previews retained after the view clears
- where: packages/diagram/src/effect/runner/previews.ts:54 (publishedPreviews)
- scenario: In a single useEffectRunner React batch, reset the displayed run, await a new run with fresh bitmaps, then reset again before the batch commits. The hook observes one transition to undefined and acknowledges it once. The runner releases only the first reset epoch, leaving the intermediate run's bitmaps held after the screen is clear, potentially until unmount. The acknowledgement needs to identify the clear that actually committed while still supporting delayed acknowledgements.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts, packages/diagram/src/effect/runner/useEffectRunner.ts
- size: design
- cause: cleared runs carry no acknowledgement identity
- confidence: sure

## A playback tick can replace the target of a pending seek
- where: packages/diagram/src/effect/runner/runner.ts:225 (createEffectRunner)
- scenario: While a slow playback evaluation is running, call seek(10), let the ordinary frame source call advance(0.016), and pause before the slow run finishes. The queued seek evaluates at 10.016 because it reads state.time when it starts. The explicit seek should evaluate at 10, or at the target of a later seek if there was one.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: pending seek reads the mutable play clock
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

<!-- done: 11 findings, files read: 10 -->

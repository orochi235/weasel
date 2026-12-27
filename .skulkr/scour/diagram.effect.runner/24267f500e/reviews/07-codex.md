## A reset batched past an intermediate run leaves its previews retained
- where: packages/diagram/src/effect/runner/previews.ts:54 (publishedPreviews)
- scenario: In a single React batch, reset after displaying run A, await a new run B, then reset again before React commits. The hook sees only the final undefined run and acknowledges the first reset, leaving B's bitmaps retained even though neither A nor B can be displayed again. If the user stays paused on that reset, the bitmaps remain until another run is drawn or the runner is disposed.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/useEffectRunner.ts, packages/diagram/src/effect/runner/runner.ts
- size: design
- cause: reset acknowledgements lack a display-state identity
- confidence: sure

## Abandoning an evaluator still starts its preview work after it returns
- where: packages/diagram/src/effect/runner/pass.ts:95 (createOwnedPass)
- scenario: While an asynchronous image evaluator is producing a bitmap, reset the runner. If the evaluator completes normally after the abort, the pass records its outputs for disposal but then also starts the value kind's asynchronous preview. The reset leaves the abandoned pass doing extra work and delays queued runs and idle until the preview settles. The pass can dispose those outputs without starting previews after abort.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation checked after preview generation
- confidence: sure

## A double-click can claim a cluster grip and then fail to rename it
- where: packages/diagram/src/effect/renameClusterAction.ts:32 (createRenameClusterContribution)
- scenario: Double-click near the edge of a cluster title grip and drift just outside it before the second release, staying within the double-click tolerance. The dispatcher tests eligibility at the press point, so the action claims the double-click, but the invoker looks up the cluster at the release point and opens no field. It should rename the cluster whose grip accepted the double-click.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: eligibility uses the press while invocation uses the release
- confidence: sure

## A wire to a removed port can suppress otherwise runnable stages as cyclic
- where: packages/diagram/src/effect/runner/order.ts:23 (runOrder)
- scenario: Load a pipeline where A feeds B and an obsolete wire from B targets an input removed from A. The look omits the wire with the missing endpoint, but the runner includes it in the dependency graph and excludes both stages as cyclic. The valid A-to-B path can run because the obsolete wire connects no input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency edges checked by stage id alone
- confidence: sure

## A wire to a missing input makes a stage count as reached
- where: packages/diagram/src/effect/runner/pass.ts:203 (inputsOf)
- scenario: Load a saved pipeline whose blur stage now declares an input named in, but whose wire still goes to its former input name. The source's image populates an undeclared key, so the runner calls blur with no image at in and records an error. No value reached any declared input, so the stage should have stayed unreached.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: input collection accepts undeclared destination ports
- confidence: sure

## A pending seek can run ahead of an intervening Run command and leave an older result displayed
- where: packages/diagram/src/effect/runner/runner.ts:162 (runQueue)
- scenario: Start a slow run with seek(1), then call seek(2), run(), and seek(3) before it finishes. The queued seek reads the latest time and evaluates at 3, then the explicit Run publishes its captured time of 2. The displayed result is for 2 while the clock says 3, even after idle. The latest seek should leave the result for 3 displayed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seek coalescing crosses explicitly queued tasks
- confidence: sure

## A preview that reuses its output bitmap can be closed before display
- where: packages/diagram/src/effect/runner/pass.ts:229 (disposeOutputs)
- scenario: A stage produces a 48-by-48 ImageBitmap for a thumbnail, and its value kind returns that existing bitmap from preview and closes bitmap values in dispose. runPipeline retains the bitmap as a preview but disposes the same object as an output before returning, so the caller receives a closed bitmap. The same alias can close a runner's published preview when a whole pass finishes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/previews.ts, packages/diagram/src/effect/runner/types.ts
- size: design
- cause: output disposal and preview ownership track the same object independently
- confidence: sure

## Filling a preview slot disables its resize following
- where: packages/diagram/src/effect/run.ts:82 (paintRun)
- scenario: Draw a stage with preview slots and a filled slot through DiagramView, then resize the stage through the body transform follower. The empty slot carries bodyRow and is restacked, but the filled slot's replacement data drops bodyRow, so its image keeps the old bounds. The image should follow the same row bounds as the empty frame.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: image substitution drops row metadata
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

<!-- done: 8 findings, files read: 10 -->

## A skipped React render leaves previews retained after reset
- where: packages/diagram/src/effect/runner/previews.ts:54 (publishedPreviews.drawn)
- scenario: In a mounted useEffectRunner, synchronously reset, await a new run, and reset again before React commits the intermediate run. The single undefined acknowledgement drains only the first reset boundary, so the intermediate run's bitmaps stay open even though the committed display is empty. If the runner stays reset, there is no further acknowledgement to release them.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/useEffectRunner.ts, packages/diagram/src/effect/runner/runner.ts
- size: design
- cause: React's coalesced display acknowledgement has no reset identity
- confidence: sure

## A queued pass step reports completion when disposal abandons it
- where: packages/diagram/src/effect/runner/pass.ts:137 (createOwnedPass step)
- scenario: Call createPass, call step, and dispose immediately in the same synchronous handler. Because step starts on the promise tail, disposal aborts the pass before it enters advance, and the pending step fulfills with undefined. The caller sees normal exhaustion instead of the documented rejection for an abandoned pending step.
- evidence: read
- severity: low
- fix:
- size: function
- cause: disposed guard bypasses the abandonment signal
- confidence: sure

## A completed evaluator can start preview work after its pass is abandoned
- where: packages/diagram/src/effect/runner/pass.ts:93 (createOwnedPass evaluate)
- scenario: Reset an EffectRunner while an asynchronous evaluator is pending. If it finishes normally after receiving the abort, the pass registers its outputs and invokes the value kind's preview before checking the signal. A slow preview now delays idle and the next queued run even though the result cannot be published. Check cancellation after taking ownership of the outputs and before starting display work.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation check follows display work
- confidence: sure

## A double-click can qualify on a cluster grip and then fail to open its name field
- where: packages/diagram/src/effect/renameClusterAction.ts:32 (createRenameClusterContribution)
- scenario: On the second click, press just inside a rack cluster's title grip and release a pixel below it. The dispatcher asks enabled at the second press, where the grip matches, but sends the release in params.world. The action accepts the double-click and then opens nothing, or opens a different grip if the release lands on one.
- evidence: read
- severity: low
- fix: packages/diagram/src/actionParamSchema.ts
- size: line
- cause: eligibility and invocation use different gesture points
- confidence: sure

## An old output port carrying many breaks display of a valid scalar result
- where: packages/diagram/src/effect/runner/pass.ts:172 (shown)
- scenario: Reopen a saved effect document with many: true on an oscillator output, a legacy shape explicitly accepted by docShape.ts. The oscillator produces a number, but shown treats the output as a many-input array and calls map on it. The stage gets a display error instead of showing the number, even though downstream stages get the correct scalar.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the input-only many flag is read on outputs
- confidence: sure

## A wire to a missing port can prevent otherwise runnable stages from executing
- where: packages/diagram/src/effect/runner/order.ts:23 (runOrder)
- scenario: Open a pipeline with a valid source-to-blur connection and a stale reverse wire from the blur output to a nonexistent source port. The effect document reader accepts those endpoint strings and the look omits the stale wire. The runner counts it as a feedback edge and silently skips both stages. The same unrestricted wire list in inputsOf can also supply values under nonexistent input IDs and make a stage run when none of its declared inputs received a value.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/pass.ts
- size: function
- cause: evaluation trusts wires without resolving their declared endpoints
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

<!-- done: 6 findings, files read: 10 -->

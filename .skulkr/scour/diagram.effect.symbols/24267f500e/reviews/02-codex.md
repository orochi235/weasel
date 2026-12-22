## Unmounting during an asynchronous step can restart evaluation after teardown
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:73 (useEffectRunner)
- scenario: Call runner.step() with an evaluator that awaits an image operation, then unmount the component before it resolves. The cleanup calls dispose(), which drops the active step pass. When the await returns, stepRun sees that its pass was replaced and retries with a fresh pass and the new, unaborted controller. It can publish a preview after the hook unsubscribes and has already closed its previews, leaving the new bitmap without a draw acknowledgement or cleanup.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: function
- cause: step retry ignores the original operation's cancellation
- confidence: sure

## Resetting a clock-backed runner leaves the clock at its old time
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:66 (useEffectRunner)
- scenario: Play to two seconds on a supplied ClockHandle, call runner.reset(), then play again. Reset clears the runner's time and the bridge pauses the clock at two seconds. On the next clock frame, the bridge seeks the runner back to the old elapsed time, undoing the reset. A clock-backed reset needs to reset the authoritative clock as well.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: design
- cause: clock bridge propagates play state but has no reset path
- confidence: sure

## Evaluator documentation gives the wrong downstream behavior for display errors
- where: packages/diagram/src/effect/runner/types.ts:28 (EffectEvaluator)
- scenario: An upstream evaluator returns an output successfully, but its value kind throws in show or rejects in preview. The evaluator type says this fails the stage the same way as an evaluator throw, which would suppress that output. createPass retains the output for downstream stages and records only a display error, as EffectStageRun.error documents.
- evidence: read
- severity: low
- fix:
- size: line
- cause: evaluator and display failures conflated in the documentation
- confidence: sure

## A clock rate change can replace a manual step with a full run
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:65 (useEffectRunner)
- scenario: Pause a clock-backed runner, then call runner.step() before the host clock loop processes its wake. The clock emits a frame at the unchanged elapsed time because its rate changed. The frame handler calls seek anyway, which queues a full run behind the step and replaces the step result, including its current-stage highlight. A transport notification at the same time should preserve the manual step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: every clock frame is treated as a time change
- confidence: sure

## Switch signal ports can miss the drawn contact
- where: packages/diagram/src/effect/symbols.ts:95 (switchSymbol)
- scenario: Choose a switch for a two-exit decision that selects between processed and dry signal using two data inputs and a boolean control. The two data wires land at one-third and two-thirds of the inlet edge, while the sole inlet trace starts at the midpoint and meets neither wire. The glyph should connect the real signal inlets or use the fallback for input arrangements it cannot represent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: variable input placement paired with a fixed single-inlet glyph
- confidence: sure

## Turning a hexagon discards the interior box used to fit its title
- where: packages/diagram/src/effect/symbolFlow.ts:21 (outline)
- scenario: Draw a titled hexagon in a vertical rack. The row version carries the hexagon's content and sizing functions, which reserve room for its pointed ends. The vertical version returns a bare path and the diagram's content and fit calculations treat the entire bounds as usable. When the title needs the available height, its content box reaches into the pointed ends instead of being fitted within the transposed interior.
- evidence: read
- severity: low
- fix: packages/diagram/src/outline.ts, packages/diagram/src/outlines/flowchart.ts
- size: design
- cause: transposition preserves the silhouette but drops its content geometry
- confidence: sure

## The stage palette drops numeric split definitions when instantiating decisions
- where: packages/diagram/src/effect/stageTypes.ts:15 (stageFromType)
- scenario: Turn the EffectChartDemo Loudness decision into a reusable palette entry with the same ports and cuts. The stage's fields can be carried into an EffectStageType through a spread, but stageFromType copies the ports and params and drops the split. The inserted decision renders as a diamond under auto instead of the threshold bar, and its cuts are missing from the stage model.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: palette schema and constructor omit decision split metadata
- confidence: sure

## Files read

packages/diagram/src/effect/runner/types.ts
packages/diagram/src/effect/runner/useEffectRunner.ts
packages/diagram/src/effect/skipFixture.ts
packages/diagram/src/effect/stageTypes.ts
packages/diagram/src/effect/symbolFlow.ts
packages/diagram/src/effect/symbolParts.ts
packages/diagram/src/effect/symbols.ts
packages/diagram/src/effect/types.ts

<!-- done: 7 findings, files read: 8 -->

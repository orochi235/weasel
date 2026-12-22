## Evaluator documentation gives the wrong downstream behavior for preview failures
- where: packages/diagram/src/effect/runner/types.ts:31 (EffectEvaluator)
- scenario: A source evaluator returns an image and its value kind's preview rejects. A caller following this contract expects the downstream filter to be skipped. createPass records the source error but keeps the image in made and evaluates the filter, as EffectStageRun.error documents.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runPipeline.ts
- size: line
- cause: stale presentation error contract
- confidence: sure

## Resetting a clock-backed runner restores the old play time on the next clock sync
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:65 (useEffectRunner)
- scenario: Play to 4 seconds on a supplied clock, then call runner.reset(). The runner resets to zero and the bridge pauses the clock, leaving its elapsed time at 4 seconds. That rate change makes the clock emit on its next sync, and the bridge seeks the runner back to 4 seconds and publishes a fresh run. Reset promises a paused, cleared runner at zero.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: design
- cause: reset changes runner time without coordinating the clock
- confidence: sure

## A switch with two signal inputs draws a lever disconnected from both inputs
- where: packages/diagram/src/effect/symbols.ts:95 (switchSymbol)
- scenario: Choose the switch symbol for a two-exit decision with two data inputs, such as a branch selecting between outcomes after comparing two values of the same type. The ports land at one-third and two-thirds of the left edge, while the drawn input lead starts halfway between them. Neither incoming wire joins the switch drawing. The symbol needs to draw leads for the ports it accepts or fall back for this stage.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/symbolParts.ts
- size: function
- cause: fixed input lead with independently spaced ports
- confidence: sure

## Preview entries can exist for ports absent from the values map
- where: packages/diagram/src/effect/types.ts:91 (EffectStageRun)
- scenario: Register a preview callback for an image type and omit show, as permitted by EffectValueKind. The pass writes a bitmap but supplies no default text for an image object, so a caller using values to enumerate the ports previews can cover misses the image. The contract should describe the independent preview map.
- evidence: read
- severity: low
- size: line
- cause: stale preview map description
- confidence: sure

## A two-band cut label sits across a straight incoming signal wire
- where: packages/diagram/src/effect/symbolParts.ts:126 (cutLabels)
- scenario: Draw a horizontal bar or crossover for a decision with one data input and one cut, with its upstream output level with the decision's signal inlet. The inlet lands at v=0.5 and the only cut label extends left from v=0.5, centered on the wire's path. The signal wire crosses the cut text, which should be readable beside the symbol.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/symbols.ts, packages/diagram/src/effect/glyphs.ts
- size: function
- cause: cut labels and signal inlet share the same edge and centerline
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

<!-- done: 5 findings, files read: 8 -->

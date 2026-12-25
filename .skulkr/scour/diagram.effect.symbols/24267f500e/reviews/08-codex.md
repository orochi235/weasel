## Runner seeks leave the attached clock at its old time until evaluation publishes
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:53 (bridgeClock)
- scenario: While paused at 1 s, call runner.seek(3) with an async evaluator. The runner changes its internal time without emitting, so the bridge leaves the clock at 1 s until a run publishes. If playback continues on the shared clock before publication, a clock frame can replace the requested time. The attached clock should move when the seek is issued.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: function
- cause: bridge relies on publication notifications to propagate clock commands
- confidence: sure

## Reset can restart a non-seekable clock
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:42 (bridgeClock)
- scenario: Attach a non-seekable clock declared with rate 1, advance it, then call runner.reset(). The runner pauses and the bridge sets rate 0, but clock.reset() restores the opening rate of 1. Its synchronous clock subscription calls runner.play(), so the subsequent pause check sees the runner already playing. Reset should leave both paused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset notification overwrites the requested play state
- confidence: sure

## Downward band symbols can draw neighboring cut labels over each other
- where: packages/diagram/src/effect/symbolParts.ts:132 (cutLabels)
- scenario: Draw a downward crossover with three frequency bands and cuts at 8000.25 and 12000.25 Hz. The cut centers are 28 px apart after transposition, and both labels occupy the same line above the box. Even at 6 px per character, their text boxes overlap. Each cut should remain readable in the column layout.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/symbolFlow.ts, packages/diagram/src/effect/symbols.ts, packages/diagram/src/effect/glyphs.ts
- size: function
- cause: spacing budgets for text height before transposition while rendered text stays horizontal
- confidence: sure

## Downward symbols skip mirroring overrides of three built-in outlines
- where: packages/diagram/src/effect/symbolFlow.ts:22 (outline)
- scenario: Use the supported registerOutline override to give diamond a right-pointing silhouette. A downward diamond transposes its ports but keeps the overridden silhouette pointing right. The override should turn with the ports, as overrides of hexagon and trapezoid already do.
- evidence: read
- severity: low
- fix:
- size: function
- cause: symmetry is assumed from a registry name that can be overridden
- confidence: sure

## Output ports accept the input-only many setting
- where: packages/diagram/src/effect/types.ts:53 (EffectPort)
- scenario: Put many: true on a mixer output when authoring an EffectStage or palette entry. The declaration accepts it, but the runner reads many solely on destination inputs, so the setting has no effect on any downstream connection. Output declarations should reject the setting and let the author put it on each receiving input.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/stageTypes.ts
- size: design
- cause: shared input and output port declaration exposes input cardinality on outputs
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

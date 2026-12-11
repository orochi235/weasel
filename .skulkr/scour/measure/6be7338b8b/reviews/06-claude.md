# Findings: measure

## A measurement drag that ends where it started still writes an undo step
- where: packages/measure/src/measureActions.ts:166 (measureDragAction onEnd)
- scenario: under any tool, drag a measurement (or a picked end) away and back to the press point, or drag an end and let snap land it on its old position, then release → `moveMeasureOps` / `moveEndOps` return setPose+setData with `from` equal to `to`, and `commitOps` applies them, so history gains an identity "Move Measurement" / "Move Measurement End" entry that undoes nothing. Core's own move path commits nothing for a zero delta (docs/unruled.md, 2026-10-20: "A zero delta commits nothing (nudge used to write identity ops)"). It should skip the commit when the delta is zero (whole move) or `landed` equals the grabbed end with an unchanged frame.
- evidence: read
- severity: low
- fix: packages/measure/src/measureActions.ts, packages/measure/src/measureEdits.ts
- size: line
- cause: no zero-delta guard before commit
- confidence: likely

## The layer draws grab handles on a picked measurement that is locked, which the hit test then refuses
- where: packages/measure/src/measureLayer.ts:48 (createMeasureLayer draw)
- scenario: pick a measurement, then lock it or its layer → `draw` still paints the two white end handles (it checks only `scene.isHidden`), but `measureHitAt` filters out `gates.locked` ids, so pressing a handle does nothing (under the measure tool it starts a new measurement instead). The same question, whether the picked measurement is editable, is answered two ways: the handles should be drawn only when the hit test would claim them (hidden or locked → no handles).
- evidence: read
- severity: low
- fix: packages/measure/src/measureLayer.ts
- size: line
- cause: draw gate checks hidden only, hit test checks hidden and locked
- confidence: sure

## Files read
packages/measure/src/MeasureReadout/MeasureReadout.module.css
packages/measure/src/MeasureReadout/MeasureReadout.stories.module.css
packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx
packages/measure/src/MeasureReadout/MeasureReadout.tsx
packages/measure/src/MeasureReadout/index.ts
packages/measure/src/actionIds.ts
packages/measure/src/actionParamSchema.ts
packages/measure/src/icons.gen.ts
packages/measure/src/index.ts
packages/measure/src/measureActions.ts
packages/measure/src/measureCommands.ts
packages/measure/src/measureContribution.ts
packages/measure/src/measureEdits.ts
packages/measure/src/measureHit.ts
packages/measure/src/measureLayer.ts
packages/measure/src/measurePainter.ts
packages/measure/src/measurement.ts
packages/measure/src/measurements.ts
packages/measure/src/testing/snapDep.ts
packages/measure/src/toolSets.ts
packages/measure/src/useMeasureTool.ts

<!-- done: 2 findings, files read: 21 -->

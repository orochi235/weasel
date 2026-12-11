## A picked measurement's end can't be grabbed where a newer measurement's end sits on top of it
- where: packages/measure/src/measureHit.ts:31 (measureHitAt), packages/measure/src/measureLayer.ts:61 (hitTest), packages/measure/src/measureActions.ts:147 (measureDragAction.start)
- scenario: Two measurements are drawn as a chain: B starts where A ends (ordinary use, since `measureEndSource` snaps a new end onto an existing one). Pick A, then press on A's shared end to move it. `measureHitAt` checks newest first and returns `{ id: B, part: 'start' }`. Under the measure tool, `hitTest` sees `hit.id !== picked`, sets `onPickedEnd` false and returns null, so the drag starts a new measurement instead of moving A's end. Under any other tool, `measureDragAction` gets B with `end = null` (B isn't picked) and moves all of B, also changing the pick to B. The picked measurement's handles are drawn at that point, so the press should move A's end.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measureLayer.ts
- size: function
- cause: end hits ranked by recency only, without preferring the picked measurement
- confidence: sure

## MeasureReadout stories ignore changed args
- where: packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx:33 (Held)
- scenario: In forge, change `from` or `to` in the controls, or switch stories while the component stays mounted. The scene and measurement are built once in a `useState` initializer from the first args, so the readout keeps showing the original measurement. `selected` does update, because `Deps` reads it on every render.
- evidence: read
- severity: low
- size: function
- cause: args read only in useState initializer
- confidence: likely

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

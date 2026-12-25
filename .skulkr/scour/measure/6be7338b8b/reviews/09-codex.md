## A measurement can capture a press far outside its six-pixel hit radius
- where: packages/measure/src/measureLayer.ts:67 (createMeasureLayer.hitTest)
- scenario: With view scale {x: 4, y: 1}, press 20 screen pixels horizontally beyond a picked endpoint. The world distance is 5, so the layer claims the press exclusively even though it is outside the six-pixel hit radius. The measure tool's click uses the same inflated reach.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measureActions.ts
- size: function
- cause: Scalar world tolerance derived from the weaker zoom axis
- confidence: sure

## Collapsing an endpoint previews a measurement the release rejects
- where: packages/measure/src/measureActions.ts:169 (measureDragAction)
- scenario: Drag the picked end exactly onto the opposite end. Preview shows a collapsed measurement with zero distance, but releasing makes no edit and the original line jumps back. The preview should reflect the edit available on release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Preview bypasses the zero-length edit check
- confidence: sure

## One readout can display a draft while its buttons act on an older measurement
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:72 (MeasureReadout)
- scenario: With an existing measurement, begin drawing a visibly different one and activate Move by or Delete from the readout during the gesture, for example using a focused button from the keyboard. The numbers show the draft while the command uses the previous saved measurement. The buttons should only be available when they correspond to the displayed measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Display gives draft priority while commands resolve saved nodes
- confidence: sure

## The start handle loses presses centered on it for short measurements
- where: packages/measure/src/measureHit.ts:35 (measureHitAt)
- scenario: Pick a four-pixel measurement at zoom 1 and press directly on the start handle. Both ends are within six pixels, so the end wins even at the start handle's exact center. The closer handle should win within that measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Fixed end-first order within a measurement
- confidence: sure

## The measure tool's angle setting is dropped when editing a picked endpoint
- where: packages/measure/src/measureActions.ts:163 (measureDragAction)
- scenario: Set Shift angle step to 45° in Measure Lab. A constrained draw uses 45° increments, but Shift-dragging the resulting picked endpoint with the same tool uses 15° increments. The layer claims the edit and its binding supplies no angleStep.
- evidence: read
- severity: medium
- fix: packages/measure/src/useMeasureTool.ts, packages/measure/src/measureContribution.ts
- size: design
- cause: Angle option is carried only by the creation binding
- confidence: sure

## The default readout story selects a shape that does not exist
- where: packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx:58 (Held)
- scenario: Open Measuring with its default selected ID "shape". The story inserts only the measurement, so the transform commands cannot demonstrate moving or rotating a selection as the fixture intends. The selected ID should resolve to a transformable scene node.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Selection fixture has no corresponding scene node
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
packages/measure/src/testing/rig.ts
packages/measure/src/testing/snapDep.ts
packages/measure/src/toolSets.ts
packages/measure/src/useMeasureTool.ts

<!-- done: 6 findings, files read: 22 -->

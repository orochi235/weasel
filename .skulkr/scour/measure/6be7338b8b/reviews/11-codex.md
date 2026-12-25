## The start handle of a short measurement can grab its end
- where: packages/measure/src/measureHit.ts:35 (measureHitAt)
- scenario: Draw and pick a 5 px horizontal measurement at zoom 1, then press exactly at its start handle and drag left. The end is within the 6 px tolerance and is tested first, so the right endpoint follows the drag. The pressed start should move.
- evidence: read
- severity: medium
- size: line
- cause: fixed endpoint priority within one measurement
- confidence: sure

## A measurement can claim a press far outside its advertised screen radius
- where: packages/measure/src/measureLayer.ts:66 (createMeasureLayer)
- scenario: At view scale x=4 and y=1, press 20 screen pixels horizontally beyond an endpoint. This is 5 world units away and passes the scalar tolerance of 6, so the measurement steals the active tool's press outside the 6 px reach. The tool's direct click route has the same problem.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measureActions.ts
- size: function
- cause: maximum world extent used as a circular hit radius
- confidence: sure

## Readout commands can act on a different measurement from the one displayed
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:72 (MeasureReadout)
- scenario: With a committed horizontal measurement and a selected shape, start drawing a vertical measurement and activate the readout's Move by button with a second input. The chip displays the vertical draft while Move by translates horizontally using the committed measurement. During endpoint editing the displayed override and committed command operands can likewise diverge. The controls should be unavailable during the mismatch or act on the displayed measurement.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureCommands.ts
- size: design
- cause: display and command resolve different measurement states
- confidence: likely

## Committing a measurement changes the shape of its ticks under nonuniform zoom
- where: packages/measure/src/measurePainter.ts:45 (MEASURE_PAINTER.paint)
- scenario: Draw a diagonal measurement with view scale x=4 and y=1. The draft uses a 10 px tick perpendicular to the displayed line. On release the painter constructs the perpendicular in world space and divides by the mean scale, so the displayed tick becomes oblique to the line and its length depends on the line's direction. Commit should preserve the draft's screen geometry.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pixelScale.ts, packages/core/src/canvas/nodeShapeTypes.ts
- size: design
- cause: scalar zoom and world-space normal used for screen-space ticks
- confidence: sure

## Dragging an endpoint onto its opposite end previews a collapse that release discards
- where: packages/measure/src/measureActions.ts:169 (measureDragAction)
- scenario: Drag the picked measurement's end onto its start. The override and readout show coincident endpoints and zero distance, yet release restores the original length because the commit rejects a zero-length measurement. The preview should represent the same rejection as commit.
- evidence: read
- severity: low
- fix: packages/measure/src/measureEdits.ts
- size: function
- cause: zero-length guard applied only to commit
- confidence: sure

## The endpoint drag's angle step is missing from its typed binding parameters
- where: packages/measure/src/actionParamSchema.ts:8 (ActionParamSchema)
- scenario: Configure the endpoint drag binding to use a 45° step through the typed action-parameter API. The endpoint action reads angleStep, and measureEditing.test.ts supplies it through an untyped params thunk, but the schema declares angleStep only for the creation action. The endpoint action should expose the option it consumes.
- evidence: read
- severity: low
- size: line
- cause: missing measure.drag schema entry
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

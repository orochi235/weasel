## Removing the destination layer during a draw leaves creation enabled
- where: packages/measure/src/measureEdits.ts:30 (measureEditAllowed)
- scenario: Configure measurements on a user annotation layer, begin a measure drag, then remove the layer through the scene API before releasing. The release check accepts the missing layer because its lock flag is undefined and tries to insert on an unknown layer, which the scene rejects. The action should decline creation when the destination disappears.
- evidence: read
- severity: medium
- size: line
- cause: missing layer treated as unlocked
- confidence: sure

## A refused measurement commit still changes the pick
- where: packages/measure/src/measureActions.ts:78 (measureCreateAction)
- scenario: A canvas applyOps handler returns false to reject an insertion while an older measurement is picked. Release writes the rejected insertion's id into picked, so the old handles disappear and the readout falls back to the newest saved measurement. A refused Delete or Clear all likewise drops the pick while the measurement survives.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureCommands.ts
- size: line
- cause: ignored commit result
- confidence: sure

## Shift constrains to the old endpoint after the opposite endpoint changes
- where: packages/measure/src/measureActions.ts:166 (measureDragAction)
- scenario: Begin dragging the end of a selected horizontal measurement from (0, 0) to (100, 0). Update the stationary start to (0, 10) through scene.update while the pointer is held, then continue horizontally with Shift and a 90° step. The snap session still aligns the dragged end to y=0, while withMeasureEnd preserves the updated start at y=10. The preview and commit can therefore land off every allowed angle.
- evidence: read
- severity: low
- size: function
- cause: snap origin captured once while the opposite end stays live
- confidence: sure

## A readout can delete a measurement in a different canvas
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:48 (useCommands)
- scenario: Mount two canvases and their readouts under shared providers, with different scenes and a saved measurement in each. Interact with canvas B, then click Delete in the readout beside canvas A. The readout displays A's measurement from its props, but its command resolves through the active input scope and deletes B's current measurement.
- evidence: read
- severity: high
- size: design
- cause: explicit display target with active-scope command routing
- confidence: sure

## A hidden preview measurement retains handles and captures pointer presses
- where: packages/measure/src/measureLayer.ts:29 (createMeasureLayer)
- scenario: Pick a saved measurement and temporarily hide it with scene.overrides.set(id, { hidden: true }). The scene stops painting its line, but the overlay still draws the handles and exclusively claims presses there. The readout also still treats it as current. All three visibility checks use stored scene flags despite reading shown endpoint data.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measurements.ts
- size: function
- cause: stored visibility gates mixed with shown data
- confidence: sure

## A narrow canvas clips readout values even after the cells wrap
- where: packages/measure/src/MeasureReadout/MeasureReadout.module.css:33 (.cell)
- scenario: Resize a clipped split-pane canvas to about 112 CSS pixels wide with an ordinary two-decimal measurement showing. The readout wraps whole cells onto new rows, but the Distance label and 9ch value still occupy one unbreakable row. The row overflows the readout and is clipped by the canvas host.
- evidence: read
- severity: low
- size: function
- cause: no wrapping or shrinkage within a value cell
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
packages/measure/src/testing/rig.ts
packages/measure/src/testing/snapDep.ts
packages/measure/src/toolSets.ts
packages/measure/src/useMeasureTool.ts

<!-- done: 6 findings, files read: 22 -->

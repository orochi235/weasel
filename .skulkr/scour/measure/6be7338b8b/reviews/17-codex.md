## Readout cells can be clipped in a narrow canvas
- where: packages/measure/src/MeasureReadout/MeasureReadout.module.css:33 (.cell)
- scenario: Put the readout in a narrow split-pane canvas and measure a long diagonal. The outer flex box wraps whole cells, but each cell keeps its label and value on one line and reserves at least 9ch for the value. Once the available content width is smaller than the Distance cell, it overflows the chip and can be clipped by the canvas host.
- evidence: read
- severity: low
- size: function
- cause: nonwrapping cells with intrinsic minimum widths
- confidence: sure

## A refused measurement edit still changes the pick
- where: packages/measure/src/measureActions.ts:78 (measureCreateAction)
- scenario: Pick an older measurement while a newer one exists, then draw another measurement on a canvas whose applyOps declines the insertion by returning false. The action picks the minted ID anyway, so the readout falls back to the newest existing measurement and the older measurement loses its handles. An unsuccessful insertion should preserve the pick. Delete and Clear have the same failure mode when their commits are refused.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureCommands.ts
- size: function
- cause: commit result ignored before updating the pick
- confidence: sure

## Dragging a measurement can overwrite concurrent edits and undo to stale data
- where: packages/measure/src/measureActions.ts:204 (measureDragAction)
- scenario: Change the measurement's label through a scene data edit while dragging one of its ends, then release. The release checks the live node for existence and locks, but moveEndOps builds the new data and the undo payload from the node captured at press. The release can restore the old label, and undo cannot restore the label that was present immediately before release.
- evidence: read
- severity: medium
- size: function
- cause: release builds write and undo data from the press snapshot
- confidence: sure

## A measurement can save a frame that moved away during the gesture
- where: packages/measure/src/measureActions.ts:62 (measureCreateAction)
- scenario: Start a measurement inside a detail frame drawn at 2×. While the pointer is held, move the frame through a scene edit, then release inside its old footprint and outside its current footprint. The frozen lookup assigns both ends to the detail, so the readout halves the distance even though the released end landed in world. The same captured lookup is used for endpoint and whole-measurement edits.
- evidence: read
- severity: low
- size: function
- cause: unit frame geometry is snapshotted at gesture start
- confidence: sure

## Measurement hit-testing can claim a line the current view omits
- where: packages/measure/src/measureLayer.ts:65 (createMeasureLayer.hitTest)
- scenario: Give a measurement node a zoom-dependent LOD that draws nothing when zoomed out. At that zoom the measurement snap source skips it through drawnAs, but the extra layer still claims an exclusive press over its stored line and may show its picked handles. The press can start dragging an invisible measurement instead of reaching the active tool.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts, packages/measure/src/measureActions.ts
- size: design
- cause: interaction checks scene gates but omits per-view drawing eligibility
- confidence: sure

## Changing the measure tool shortcut can clear a live draft
- where: packages/measure/src/useMeasureTool.ts:55 (useMeasureTool)
- scenario: A host updates the keybinding prop while a measurement drag is in progress, or recreates the same keybinding object on a parent render. The returned tool has new lifecycle callbacks, so useToolLifecycle deactivates and reactivates the same tool ID. Deactivation clears the draft, and the draft stays gone until another pointer move. The measurement and readout disappear even though the same drag is still running.
- evidence: read
- severity: low
- size: function
- cause: lifecycle callbacks are recreated with shortcut configuration
- confidence: sure

## A readout under a shared provider can delete another canvas's measurement
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:48 (useCommands)
- scenario: Mount two canvases for different scenes under one actions provider, each with its own contribution and a sibling readout. After working in the second canvas, use the first readout's Delete button. Its numbers come from the first scene and measurement store passed as props, while trigger resolves the action in the active scope and deletes the second canvas's measurement.
- evidence: read
- severity: medium
- size: design
- cause: readout data is local but command dispatch follows the active scope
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
<!-- done: 7 findings, files read: 22 -->

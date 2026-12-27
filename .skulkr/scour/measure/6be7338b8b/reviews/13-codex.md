## The readout clips values in narrow canvas hosts
- where: packages/measure/src/MeasureReadout/MeasureReadout.module.css:35 (.cell)
- scenario: Put the readout in a 140px-wide canvas host with a normal Distance value. The outer flex container wraps between cells, but the Distance cell cannot shrink below its label, gap and 9ch value width. It overflows the available content width and can be clipped at the host edge. The readout promises to keep its values within the host.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: nonwrapping cells with an intrinsic minimum width
- confidence: sure

## A refused measurement write still changes the pick
- where: packages/measure/src/measureActions.ts:78 (measureCreateAction)
- scenario: A canvas supplies an applyOps hook that returns false to veto a draw. Releasing the drag replaces the existing pick with the freshly minted id even though no node was inserted, so the readout falls back to the newest saved measurement. The same unchecked commit result in Delete and Clear all drops the existing pick when removal is refused. On refusal the existing pick should remain.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureCommands.ts
- size: line
- cause: ignored commitOps success result
- confidence: sure

## Removing a user annotation layer during a drag leaves creation trying to insert into it
- where: packages/measure/src/measureEdits.ts:30 (measureEditAllowed)
- scenario: Set up the tool on a user-created annotation layer and remove that layer through scene.removeLayer while drawing. Release still passes the edit gate because a missing layer is treated as unlocked. The insertion then targets an unknown layer. The gesture should discard the draft when its destination is gone.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureActions.ts
- size: function
- cause: missing target layer treated as writable
- confidence: sure

## An in-flight drag writes the old measurement over a replacement at the same id
- where: packages/measure/src/measureActions.ts:202 (measureDragAction)
- scenario: Start dragging a measurement, then remove it and insert a different measureNode with the same id before release. The commit gate checks only that the id now exists and is unlocked. Both end drags and whole drags build their writes from the old captured node and overwrite the replacement's pose and data. The stale drag should leave the replacement alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no incarnation check at commit
- confidence: sure

## Measurements on a parallax annotation layer separate from their handles
- where: packages/measure/src/measureLayer.ts:42 (createMeasureLayer)
- scenario: Use an annotation layer with parallax pan 0.5 and pan the camera. The saved measurement paints through the layer's derived camera, but its handles and hit zones use the unadjusted view. Releasing a new measurement also moves its line away from the draft position. The line, draft, handles, and hit zones should agree on the layer's plane.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureActions.ts, packages/measure/src/measureHit.ts
- size: design
- cause: annotation coordinates assumed to share the base camera
- confidence: sure

## A view can hide the measurement line while its hit area still steals presses
- where: packages/measure/src/measureLayer.ts:65 (createMeasureLayer)
- scenario: Use the view's layerVisibility to hide notes while leaving the registered measurement overlay enabled. The scene painter omits the lines, but the overlay checks scene flags alone and can draw their handles or claim a drag over an invisible line. With the measure tool active the click fallback also uses only scene flags. The view's layer filter should govern those interactions.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureActions.ts, packages/measure/src/measureHit.ts
- size: function
- cause: interaction ignores view-specific layer visibility
- confidence: sure

## A measurement drag overwrites a label changed while the drag is active
- where: packages/measure/src/measureActions.ts:205 (measureDragAction)
- scenario: Start moving a measurement and change its layer-list name before releasing, using the data.label update exercised by apps/draw/src/LayersPanel.test.tsx. The drag writes an entire data object derived from its press-time node, restoring the old label. It should preserve the current label when committing the new endpoints.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureEdits.ts
- size: function
- cause: press-time data reused as the base for a whole-object write
- confidence: sure

## Moving a unit frame during a drag can assign the released endpoint to its old position
- where: packages/measure/src/measureActions.ts:62 (measureCreateAction)
- scenario: Begin a measurement inside a frame with drawnAt 2, then move the frame during the drag so the release point lies inside the frame's new box but outside its old one. The start records the frame, but the end records the root using the press-time box, so the saved measurement reads world units instead of dividing by 2. The editing path freezes the same lookup at line 183. Releasing an end should record the frame it actually lands in.
- evidence: read
- severity: low
- fix:
- size: function
- cause: frame geometry captured once at press
- confidence: sure

## Re-rendering an active measure tool with an inline shortcut clears its live readout
- where: packages/measure/src/useMeasureTool.ts:55 (useMeasureTool)
- scenario: Pass the documented keybinding option as an inline object, start drawing, and re-render the parent while holding the pointer still. The fresh keybinding object recreates the lifecycle callbacks, so useToolLifecycle deactivates and reactivates the same active tool. Deactivation clears the draft and the readout falls back to the saved measurement or disappears until another pointer move. An unchanged shortcut should leave the in-progress draft visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifecycle callback identity tied to shortcut object identity
- confidence: sure

## The test rig cannot invoke the ambient measurement pick action
- where: packages/measure/src/testing/rig.ts:27 (setup)
- scenario: Test a click under another tool by calling setup().run(MEASURE_ACTION_IDS.pick, { affordance: onHit({ id, part: 'line' }) }). The rig advertises every measure action but never adds measurePickAction, so run dereferences an undefined action and throws before reaching pick behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing action in rig registration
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

<!-- done: 10 findings, files read: 22 -->

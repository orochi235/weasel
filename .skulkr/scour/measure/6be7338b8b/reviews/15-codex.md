## A refused measurement creation replaces the existing pick
- where: packages/measure/src/measureActions.ts:78 (measureCreateAction)
- scenario: With an older measurement picked, draw a new one on a canvas whose applyOps hook returns false for the insert. commitOps returns false, but the action picks the newly minted ID anyway. The ID does not exist, so the readout falls back to the newest saved measurement and the old pick loses its handles. Preserve the pick when the insert is refused.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ignored commit result
- confidence: sure

## A refused delete or clear drops the measurement pick
- where: packages/measure/src/measureCommands.ts:107 (remove and clearAll)
- scenario: Pick an older measurement, then click Delete or Clear all while the canvas's applyOps hook refuses the batch by returning false. The measurements remain, but their pick is cleared and the readout switches to the newest. A refused command should leave the pick intact.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ignored commit result
- confidence: sure

## Removing the destination layer during a drag leaves measurement creation armed
- where: packages/measure/src/measureEdits.ts:30 (measureEditAllowed)
- scenario: Begin drawing on a user annotation layer and remove that layer through scene.removeLayer before releasing. The release check treats the absent layer as unlocked and sends an insert for an unknown layer. There is no valid destination, so it should discard the draft without attempting the insert.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureActions.ts
- size: function
- cause: missing layer treated as editable
- confidence: sure

## Moving a unit frame during a measurement drag leaves its landing box stale
- where: packages/measure/src/measureActions.ts:62 (measureCreateAction and measureDragAction)
- scenario: Begin drawing inside a unit frame declared at 0.5×. While the gesture is open, a programmatic or collaborative scene pose edit moves the frame away. Release at another point in the old box. The release associates both endpoints with the moved frame and the readout doubles the world length, even though the moving endpoint landed outside that frame. Resolve the moving endpoint's frame against the scene at release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture-long snapshot of mutable frame geometry
- confidence: sure

## A readout can execute the command on a different canvas than the one it displays
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:48 (useCommands)
- scenario: Under a shared ActionsProvider, mount two canvases with separate measurements and a sibling readout for the first. Give both canvases saved measurements and activate the second. The readout continues showing the first scene from its props, but its Delete button resolves measure.delete in the active second canvas and deletes that canvas's current measurement. The commands should target the canvas whose measurement the readout shows.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ambient command scope independent of the displayed scene
- confidence: sure

## Measurement handles and hit targets drift away from lines on parallax layers
- where: packages/measure/src/measureLayer.ts:42 (createMeasureLayer)
- scenario: Put measurements on an annotation layer configured with pan parallax of 0.5 and pan the view. The scene painter draws the line using the annotation layer's camera, while the overlay draws handles and tests pointer hits with the unadjusted camera. Clicking the visible line can miss and pressing the displaced handles can edit it. Paint, draft, placement, and hit testing should agree on the layer's coordinates.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureActions.ts, packages/measure/src/measureHit.ts
- size: design
- cause: annotation plane not carried into measurement interactions
- confidence: sure

## The readout's Delete button can delete a hidden measurement it does not show
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:48 (useCommands)
- scenario: Tune measure.delete with params.id set to a hidden measurement, as the action schema permits, while the readout displays a different saved measurement. The button calls trigger with only the action ID, so the tuning supplies the hidden target and the button deletes it. The readout's Delete button should use the ID of the displayed saved measurement. Its enabled state should use the same target, and the button should stay disabled during a draft.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readout leaves command target to action defaults
- confidence: sure

## A preview-hidden measurement keeps its handles and intercepts presses
- where: packages/measure/src/measureHit.ts:30 (measureHitAt)
- scenario: Use the scene overrides to preview hiding a picked measurement. The scene renderer honors the override, but the measurement layer checks visibility on the stored node before it draws handles or claims a hit, so a press on the vanished measurement still goes to measurement editing. The readout likewise keeps showing it. Visibility checks for these surfaces should use the preview flags.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureLayer.ts, packages/measure/src/measurements.ts
- size: function
- cause: visibility gates read stored flags instead of shown flags
- confidence: sure

## A short canvas host clips the readout's command rows
- where: packages/measure/src/MeasureReadout/MeasureReadout.module.css:5 (.readout)
- scenario: Mount the readout in a 320px-wide, 80px-high positioned canvas host with overflow hidden, as can occur when resizing a split pane. The commands and four value cells wrap into several rows. The bottom inset stays fixed and the readout grows above the host, clipping the commands first. The host needs a height constraint or a layout that keeps those commands reachable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wrapped height is unconstrained
- confidence: likely

## The action rig omits the ambient pick action it claims to provide
- where: packages/measure/src/testing/rig.ts:27 (setup)
- scenario: A measurement test uses setup().run(MEASURE_ACTION_IDS.pick, { affordance: onHit(...) }) to exercise the normal ambient click. The lookup returns undefined and run throws before it can invoke the action. Register the ambient pick alongside the other measurement actions in the rig.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete rig action registration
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

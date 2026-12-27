## A rejected measurement creation discards the existing pick
- where: packages/measure/src/measureActions.ts:78 (measureCreateAction)
- scenario: Pick an older measurement, then draw another on a canvas whose applyOps returns false for the insert. The action picks the uncommitted id, so the old handles disappear and the readout switches to the newest saved measurement. A refused insertion should preserve the previous pick.
- evidence: read
- severity: medium
- size: line
- cause: ignored commit result
- confidence: sure

## A rejected deletion or clear drops the pick
- where: packages/measure/src/measureCommands.ts:107 (remove), packages/measure/src/measureCommands.ts:134 (clearAll)
- scenario: Pick an older measurement and press Delete or Clear all while the canvas's applyOps refuses the batch. The measurement survives but the pick is cleared, moving the readout to the newest saved measurement and removing the picked handles. The pick should remain on the surviving measurement.
- evidence: read
- severity: medium
- size: line
- cause: ignored commit result
- confidence: sure

## The readout can enable Delete for one measurement and remove another
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:95 (MeasureReadout)
- scenario: Register a variant of measure.delete with params naming an older measurement, while the readout displays the newest one. The button uses the variant's target to decide whether Delete is enabled, then triggers without the params and removes the newest measurement. The check and invocation should address the same target.
- evidence: read
- severity: medium
- size: line
- cause: action item params dropped at invocation
- confidence: sure

## Removing the annotation layer mid-drag leaves Measure trying to insert into it
- where: packages/measure/src/measureEdits.ts:30 (measureEditAllowed)
- scenario: Draw on a user layer declared with annotation: true, remove that layer through scene.removeLayer before release, then release. The missing layer passes the optional-chain lock check and the insert reaches a scene that rejects unknown layers. Release should discard the draft once its destination no longer exists.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureActions.ts
- size: function
- cause: missing layer treated as writable
- confidence: sure

## Hiding the measurement layer still allows drawing and saving invisible measurements
- where: packages/measure/src/measureEdits.ts:30 (measureEditAllowed)
- scenario: Hide Notes with scene.setLayerVisible, then use Measure. The action accepts the layer, the screen overlay shows the draft, and release saves a measurement that immediately disappears into the hidden layer. The tool should decline to draw into a hidden destination, including one hidden during the drag.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureActions.ts, packages/measure/src/measureLayer.ts
- size: function
- cause: creation gate checks only locks
- confidence: sure

## A measurement drag can write to a node that left the measurement layer
- where: packages/measure/src/measureActions.ts:202 (measureDragAction)
- scenario: Begin an end drag, move the measurement onto the main layer via scene.setLayer while the gesture is live, then release. The package's current-measurement lookup has already stopped recognizing it, but the drag rewrites its ends and pose on the main layer. Release should revalidate that the target still belongs to these measurements.
- evidence: read
- severity: medium
- size: function
- cause: commit validates existence and lock but omits membership
- confidence: sure

## Measurement handles and picking ignore transient visibility
- where: packages/measure/src/measurements.ts:80 (currentMeasureId), packages/measure/src/measureHit.ts:30 (measureHitAt), packages/measure/src/measureLayer.ts:30 (createMeasureLayer)
- scenario: Temporarily hide a picked measurement with scene.overrides.set(id, { hidden: true }). The painter suppresses the line, but the handles remain, the old line still claims clicks, and the readout still offers commands for the hidden measurement. A snap host without a drawnAs callback also continues offering its endpoints through measureEndSource. Clearing the override should restore those affordances. An override that reveals a stored-hidden measurement has the inverse mismatch.
- evidence: read
- severity: medium
- size: function
- cause: visibility gates read stored flags while the renderer reads shown flags
- confidence: sure

## A parallax annotation layer renders away from its handles and hit targets
- where: packages/measure/src/measureLayer.ts:42 (createMeasureLayer), packages/measure/src/measureLayer.ts:65 (createMeasureLayer)
- scenario: Give the notes layer pan: 0.5 via scene.setLayerParallax, draw a measurement, and pan the view. The saved line follows the annotation layer's parallax plane, but the handles use the base view and hitTest checks base-world coordinates. A press on the visibly drawn endpoint can miss and a press away from it can claim the invisible target.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureActions.ts, packages/measure/src/measureHit.ts
- size: design
- cause: overlay and input assume the annotation layer uses the base plane
- confidence: sure

## Changing the Measure shortcut clears the draft in a live drag
- where: packages/measure/src/useMeasureTool.ts:54 (useMeasureTool)
- scenario: While a Measure drag is live, rerender the host with a new keybinding or a fresh inline keybinding object. The memo recreates the lifecycle callbacks, so useToolLifecycle calls the outgoing callback and clears the draft even though the tool still holds the same active slot and the drag is still live. The draft should remain visible until the gesture ends.
- evidence: read
- severity: low
- size: function
- cause: lifecycle callback identity tied to shortcut props
- confidence: sure

## A narrow story viewport clips the readout demo horizontally
- where: packages/measure/src/MeasureReadout/MeasureReadout.stories.module.css:3 (stage)
- scenario: Open the MeasureReadout story in a roughly 320px preview. The stage remains 640px wide, so the readout lays itself out for 640px and can run beyond the visible preview. The stage should honor the available width so the readout can wrap.
- evidence: read
- severity: low
- size: line
- cause: fixed story stage width
- confidence: sure

## The fallback measurement changes when an older node is reordered
- where: packages/measure/src/measurements.ts:83 (currentMeasureId)
- scenario: Add A and then B, clear the explicit pick, and use scene.reorder to bring A above B. The readout and Delete now target A because nodesOnLayer is in render order, even though B is still the newest measurement promised by the tool.
- evidence: read
- severity: low
- size: design
- cause: render stacking order used as creation order
- confidence: sure

## A unit frame moved during drawing leaves the measurement in stale units
- where: packages/measure/src/measureActions.ts:62 (measureCreateAction), packages/measure/src/measureActions.ts:183 (measureDragAction)
- scenario: Begin a measurement with its start outside a 2× unit frame, then move that frame over both endpoints before release using a scene edit. The press-time lookup still says the endpoints are outside, so the saved readout remains in world units even though both endpoints now land inside the frame. The same press-time lookup used for an edited end ignores a frame that moves under it during the edit.
- evidence: read
- severity: low
- size: function
- cause: unit frame positions frozen at gesture start
- confidence: sure

## A readout can run the other canvas's measurement commands
- where: packages/measure/src/MeasureReadout/MeasureReadout.tsx:48 (useCommands)
- scenario: Mount two measured canvases with independent scenes and readouts under a common ActionsProvider. After pointer input in B activates its action scope, A's readout still renders the values from its props, but its Delete button uses B's registry entry and deletes B's current measurement. A button beside A's measurement should target A or be unavailable.
- evidence: read
- severity: medium
- size: design
- cause: display is scene-bound but commands follow the global active action scope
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

<!-- done: 13 findings, files read: 22 -->

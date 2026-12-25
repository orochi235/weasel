## Shape Builder commits obsolete geometry after an operand changes during a drag
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:153 (createShapeBuilderActions)
- scenario: A user starts merging overlapping paths, then a collaborative or programmatic edit changes one operand before release. The drag commits the faces and replacement plan captured at press, overwriting the intervening geometry instead of invalidating the gesture.
- evidence: read
- severity: medium
- size: function
- cause: drag commit uses an unvalidated press-time plan
- confidence: likely

## Snip preview treats matching path identity as proof that its scene snapshot is current
- where: packages/path-tools/src/snip/piecePreview.ts:29 (createPiecePreview)
- scenario: A preview producer shows a path, the scene changes elsewhere, and the producer reuses the same path object to show the still-valid preview. current() hides the old version, and show() refuses to record the new version, so the preview stays hidden.
- evidence: read
- severity: low
- size: line
- cause: identity shortcut ignores scene and version
- confidence: sure

## Tug commits the last move instead of the release position
- where: packages/path-tools/src/tug/tugPath.ts:128 (tugPathAction)
- scenario: Drag an endpoint, then release farther along its tangent than the last delivered move. Tug commits the previous preview and omits the release sample from replay, so the final length does not reflect where the endpoint was released.
- evidence: read
- severity: medium
- size: function
- cause: onEnd ignores its context
- confidence: sure

## Spiro insertion misses presses on straight segments
- where: packages/path-tools/src/spiro/spiroInsertPoint.ts:44 (spiroInsertAt)
- scenario: Press exactly a quarter of the way along a 100 px straight span between spiro corners. nearestSegmentT reports 0.25 as a linear fraction, but cubicPointAt with controls coincident with the ends evaluates at 15.625 px. The resulting 9.375 px error exceeds the 8 px hit radius, so the tool refuses to insert a point on the curve.
- evidence: read
- severity: medium
- size: line
- cause: linear parameter evaluated as a cubic parameter
- confidence: sure

## Snip can erase a line that only touches another outline at its endpoint
- where: packages/path-tools/src/snip/snip.ts:31 (planSnip)
- scenario: Click in the middle of an open line whose endpoint touches the middle of another line, with no interior crossing. The geometry routine finds a touch, filters it out of the usable stops, then returns the entire line as removed. The snip action deletes the line although there was no usable cut.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/snipPath.ts
- size: line
- cause: empty stop check precedes endpoint filtering
- confidence: sure

## Snip reaches farther than its configured screen radius in stretched views
- where: packages/path-tools/src/snip/snip.ts:31 (planSnip)
- scenario: With view scale x=4 and y=1 and a 6 px reach, click 16 screen pixels horizontally from a vertical stroke with crossings. The world-space distance is 4, and pxReach supplies 6, so preview and click both accept the stroke.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shared/scenePaths.ts, packages/path-tools/src/snip/snip.ts, packages/geom/src/paths/snipPath.ts
- size: function
- cause: broad-phase world radius also used for final hit testing
- confidence: sure

## Warp drags commit the last move instead of the release position
- where: packages/path-tools/src/warp/warpActions.ts:181 (createWarpDragAction)
- scenario: Drag a plane corner and release at a position different from the last move event. The dispatcher ends the action directly with the pointer-up context. The warp commits the old corner position and last-operation replay also uses that old position.
- evidence: read
- severity: medium
- size: function
- cause: release location never sampled
- confidence: sure

## Warp skips newly loaded text when the pointer position is unchanged
- where: packages/path-tools/src/warp/warpActions.ts:175 (createWarpDragAction)
- scenario: Select a path and text with an unloaded face, move a fresh cloth control, then let the face load while holding the control still and release. Retargeting is only attempted after the position-change check and never on release. The path warps and the ready text is left as text.
- evidence: read
- severity: medium
- size: function
- cause: pointer coordinates are the only retarget invalidation signal
- confidence: sure

## Separately moved warp controls can disappear far from the origin
- where: packages/path-tools/src/warp/warpTargets.ts:135 (samePlacement)
- scenario: Warp two nearby shapes at x=10000 together, then move one horizontally by 8 world units and select both. The grouping tolerance is over 10 world units, so the layer shows one group of controls and dragging one moves both shapes even though their controls are now in distinct places.
- evidence: read
- severity: medium
- size: line
- cause: control grouping tolerance grows with absolute document position
- confidence: sure

## Adding a pin to one selected warp also adds pins to separate selected warps
- where: packages/path-tools/src/warp/warpActions.ts:237 (createAddPinAction)
- scenario: Select two distant paths with independent pin warps and click inside only the left path to place a pin. The action adds a pin to every returned target, so the right warp gains a control at the left path and a new constraint far outside its shape. Subsequent control presses at that location can pick the unintended warp.
- evidence: read
- severity: medium
- size: function
- cause: selected-body target is discarded before choosing a warp group
- confidence: sure

## Warp commits stale shape data after a concurrent edit on a target
- where: packages/path-tools/src/warp/warpActions.ts:84 (commitTargets)
- scenario: Start a plane drag and have a host update the target's fill while it is held. The final setData op is assembled from the captured target and an entire data object based on that target, so releasing restores the old fill and undo also has the old data as its baseline.
- evidence: read
- severity: medium
- size: function
- cause: gesture writes a full press-time node snapshot
- confidence: sure

## Slice leaves operand replacement outside undo and redo
- where: packages/path-tools/src/slice/slicePaths.ts:84 (slicePaths)
- scenario: Select a path, slice it, and undo. The batch restores the original geometry, but the operand change was written after the batch. With a host-supplied operands store the old operands can still point to deleted pieces, and redo has no selection operation to select the pieces again.
- evidence: read
- severity: medium
- size: line
- cause: operand update is outside the history entry
- confidence: sure

## Files read

packages/path-tools/src/shapeBuilder/index.ts
packages/path-tools/src/shapeBuilder/shapeBuilder.ts
packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts
packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts
packages/path-tools/src/shared/handBackOperands.ts
packages/path-tools/src/shared/outlineSession.ts
packages/path-tools/src/shared/scenePaths.ts
packages/path-tools/src/shared/strokeClickTool.ts
packages/path-tools/src/shared/testing/editHarness.ts
packages/path-tools/src/shared/testing/lastOperation.tsx
packages/path-tools/src/shared/testing/outlineScene.ts
packages/path-tools/src/slice/slice.ts
packages/path-tools/src/slice/slicePaths.ts
packages/path-tools/src/slice/slicePendingCut.ts
packages/path-tools/src/slice/slicePendingCutLayer.ts
packages/path-tools/src/slice/useSliceTool.ts
packages/path-tools/src/snip/piecePreview.ts
packages/path-tools/src/snip/snip.ts
packages/path-tools/src/snip/useSnipTool.ts
packages/path-tools/src/spiro/index.ts
packages/path-tools/src/spiro/spiroCommands.ts
packages/path-tools/src/spiro/spiroInsertPoint.ts
packages/path-tools/src/spiro/spiroMarkers.ts
packages/path-tools/src/spiro/spiroPreset.ts
packages/path-tools/src/spiro/spiroPreviewLayer.ts
packages/path-tools/src/spiro/spiroRepresentation.ts
packages/path-tools/src/spiro/spiroShape.ts
packages/path-tools/src/spiro/useSpiroTool.ts
packages/path-tools/src/toolSets.ts
packages/path-tools/src/tug/tugPath.ts
packages/path-tools/src/tug/useTugTool.ts
packages/path-tools/src/warp/pathWarp.ts
packages/path-tools/src/warp/useWarpTool.ts
packages/path-tools/src/warp/warpActions.ts
packages/path-tools/src/warp/warpHandles.ts
packages/path-tools/src/warp/warpParams.ts
packages/path-tools/src/warp/warpSelection.ts
packages/path-tools/src/warp/warpSettingsForm.ts
packages/path-tools/src/warp/warpTargets.ts

<!-- done: 12 findings, files read: 39 -->

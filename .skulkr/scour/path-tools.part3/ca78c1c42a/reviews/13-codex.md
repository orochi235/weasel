## Shape Builder can commit obsolete faces after an operand changes during the drag
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:153 (createShapeBuilderActions)
- scenario: Start dragging across two selected paths, then move one through a separate document update before releasing. The release commits pieces from the old outlines and replaces the moved path with its old geometry. Releasing should reject a plan whose source geometry changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: captured plan committed without revalidation
- confidence: sure

## Snip measures its screen-pixel reach as a circular world-space radius
- where: packages/path-tools/src/snip/snip.ts:31 (planSnip)
- scenario: Stretch the view more horizontally than vertically and click the same screen distance from a horizontal and a vertical stroke. The scalar world radius gives the two directions different screen reach, so the documented pixel threshold cannot hold in both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: isotropic hit test under anisotropic view
- confidence: sure

## Shape Builder caches a failed text outline after the font becomes available
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:29 (createPlanCache)
- scenario: Hover a selection of a shape and text while its outline font is loading. Resolution returns an outline failure and caches null. Once parsing completes, hover and click keep using null while the serialized node, paint and view remain identical. The same selection should become usable once its outline is ready.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline readiness absent from cache invalidation
- confidence: sure

## Slice updates operands outside the undo entry
- where: packages/path-tools/src/slice/slicePaths.ts:83 (slicePaths)
- scenario: Slice a selected rectangle and undo. The batch restores the original rectangle and removes the pieces, but it has no selection op to restore the original operand. With a host-owned operand set, it can still name the removed pieces. Undo and redo should restore the operands appropriate to each version of the cut.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: operand update outside the committed batch
- confidence: sure

## Warp skips newly loaded text when the pointer stays at the last control position
- where: packages/path-tools/src/warp/warpActions.ts:175 (createWarpDragAction)
- scenario: Drag a fresh warp over a shape and text whose outline is loading. Hold the control still while the face becomes ready, then release. The unchanged-position shortcut bypasses retargeting and onEnd commits only the earlier shapes. The ready text should join the warp before commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer-position cache ignores asynchronous target changes
- confidence: sure

## Warp groups independently moved paths more loosely farther from the origin
- where: packages/path-tools/src/warp/warpTargets.ts:135 (samePlacement)
- scenario: Warp two paths together around x=10000, then translate one 5 units by itself and reselect both. The position-derived tolerance exceeds 10 units, so the distinct controls still count as one group. Dragging the shared handle drives the independently moved path too, although its controls should have split from the original group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement comparison tolerance scales with absolute document position
- confidence: sure

## Spiro previews a smooth point while Alt-click will place a corner
- where: packages/path-tools/src/spiro/useSpiroTool.ts:64 (spiroActions)
- scenario: Place several points, hold Alt and aim at the next point. The preview solves the curve through a smooth point, while the Alt-click binding places a corner, which changes the incoming curve. The preview should use the kind the click will place.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview hardcodes the cursor point kind
- confidence: sure

## Piece previews cannot reuse the same path after a scene revision
- where: packages/path-tools/src/snip/piecePreview.ts:29 (createPiecePreview)
- scenario: A preview caller shows a path, makes an unrelated scene edit, then shows its still-valid cached path again. current() correctly hides the old revision, but show() discards the new submission and cannot make the preview visible again until the path object changes. A fresh submission should capture the scene and revision even when the path is reused.
- evidence: read
- severity: low
- fix:
- size: line
- cause: deduplication compares path identity alone
- confidence: sure

## Snipping an entire stroke also deletes its dependent nodes
- where: packages/path-tools/src/snip/snip.ts:63 (snipPathAction)
- scenario: Snip an open stroke that touches a cutter only at its endpoint and which another mark depends on. The whole stroke is removed and the scene cascades the deletion to the dependent mark. The neighboring Slice behavior explicitly skips leaves with a larger removal closure, preserving geometry outside the cut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-stroke deletion lacks a removal-closure guard
- confidence: sure

## Shape Builder keeps stale glyph faces when a text operand's parent moves
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:26 (createPlanCache)
- scenario: Hover a selection containing a text operand and a path, then move the text operand's parent and hover again. The text node's stored local pose and serialized fields can all stay the same, while its outlined glyphs move in world space. The cache reuses the previous faces, so hover and click target the old glyph placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline cache keys on the stored leaf instead of world geometry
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
<!-- done: 10 findings, files read: 39 -->

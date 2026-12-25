## Alt bypasses the marquee fallback with too few operands
- where: packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts:58 (useShapeBuilderTool)
- scenario: Hold Alt and drag with one operand selected. The face drag is disabled and the marquee binding only allows Shift, so the documented marquee fallback does not run.
- evidence: read
- severity: low
- fix: packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts
- size: line
- cause: mismatched modifier matching
- confidence: likely

## Snip uses an oversized hit radius along the more zoomed axis
- where: packages/path-tools/src/snip/snip.ts:33 (planSnip)
- scenario: With view scale x=4 and y=1, click 16 screen pixels horizontally from a vertical snippable stroke at the default 6px reach. The scalar world-space reach includes the stroke even though it lies outside the configured screen-space reach.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/snip/snip.ts
- size: function
- cause: isotropic world-space hit test
- confidence: likely

## Warp drag commits the last move instead of the release position
- where: packages/path-tools/src/warp/warpActions.ts:181 (createWarpDragAction)
- scenario: Drag a corner and release at a different coordinate from the last delivered move. The commit and its replay use the last move, so the corner lands short of the release.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/warp/warpActions.ts
- size: function
- cause: release context ignored
- confidence: likely

## Tug commits the last move instead of the release position
- where: packages/path-tools/src/tug/tugPath.ts:128 (tugPathAction)
- scenario: Drag an open end and release beyond the last move. Tug uses the preview made at that move and drops the release coordinate and final Shift state.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/tug/tugPath.ts
- size: function
- cause: release context omitted from move history
- confidence: likely

## Shape Builder reuses faces after an outlined child moves with its parent
- where: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:26 (createPlanCache)
- scenario: Hover overlapping operands including a shape stored through the adapter's outline fallback, then move its parent through another scene edit while keeping the same operands and relative stack. The child's raw record is unchanged, so the tool can show and commit faces at their old positions even though the adapter now supplies a different world outline.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts
- size: function
- cause: raw node used as world outline cache key
- confidence: likely

## Holding the warp control still can prevent loaded text from joining the edit
- where: packages/path-tools/src/warp/warpActions.ts:175 (createWarpDragAction)
- scenario: Warp a selection containing a path and text whose font starts loading during the drag. Move the control, wait for the font, then release at that position. The release commits the existing shapes without a conversion retry, and even an intervening move event at the same coordinate returns before retargeting. The text stays unwarped despite its font being ready when the edit commits.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/warp/warpActions.ts
- size: function
- cause: conversion retries gated on coordinate changes
- confidence: sure

## A small independent move leaves warp controls incorrectly shared far from the origin
- where: packages/path-tools/src/warp/warpTargets.ts:135 (samePlacement)
- scenario: Warp two paths together around world x=10000, then translate one by five world units and select both. The roughly ten-unit tolerance considers their different controls coincident. The layer draws one set, and dragging it drives both, pulling the independently moved path toward the other's controls.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/warp/warpTargets.ts
- size: function
- cause: control tolerance grows with absolute world position
- confidence: sure

## Slice leaves replacement selection outside its undo entry
- where: packages/path-tools/src/slice/slicePaths.ts:82 (slicePaths)
- scenario: Use a host with its own operands dep, select a path, and slice it. Slice sets operands to the new piece IDs after committing. Undo restores the original path through the recorded ops but has no recorded operands change to restore its ID, so the host can be left pointing at removed pieces.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/slice/slicePaths.ts
- size: line
- cause: operands update outside the batch
- confidence: sure

## Reusing the same preview path cannot refresh an invalidated preview
- where: packages/path-tools/src/snip/piecePreview.ts:29 (createPiecePreview)
- scenario: A caller shows a path, an unrelated scene edit increments the version, and the caller shows the same path object again after confirming it still applies. The identical-path guard skips the new version, so current still returns null.
- evidence: read
- severity: low
- fix: packages/path-tools/src/snip/piecePreview.ts
- size: line
- cause: deduplication ignores scene and version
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
<!-- done: 9 findings, files read: 39 -->

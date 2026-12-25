## Overriding the anchor stroke leaves the default selected fill in the theme color
- where: packages/core/src/domains/paths/anchorMarkers.ts:55 (pathOverlayStyleOf)
- scenario: Pass a custom anchorStroke and omit anchorFillSelected. Selected anchors have the custom outline and the theme fill, although the style promises that the selected fill defaults to the anchor stroke color.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/anchorMarkers.ts
- size: line
- cause: selected fill defaults before the stroke override
- confidence: sure

## Inserting an anchor loses the interpolated stroke width when the base width is omitted
- where: packages/core/src/domains/paths/anchorData.ts:54 (carryWidths)
- scenario: Insert a midpoint on a straight segment with vertex widths 5 and an unset entry and no stroke.width. The existing stroke fallback is 1, so the midpoint should get width 3. The edit passes NaN as the fallback, making both blended sides NaN and the inserted anchor draw at width 1.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/anchorData.ts
- size: line
- cause: omitted width uses the screen-length sentinel instead of the default width
- confidence: sure

## Inserting an anchor discards a blend of world and screen stroke widths
- where: packages/core/src/domains/paths/anchorData.ts:54 (carryWidths)
- scenario: At a scale of 2, split a straight segment with stroke.width set to { px: 2 } and vertex widths 5 and unset. The old segment is 6 screen pixels wide at its midpoint, halfway between 10 and 2. The new midpoint inherits the 2-pixel base width because blending with the unresolved fallback produces NaN.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/anchorData.ts, packages/paint/src/vertexWidth.ts, packages/stroke/src/tessellate/vertexWidths.ts
- size: design
- cause: mixed-unit interpolation is stored as an unset width
- confidence: sure

## A painter registered in another scene can disable editing of a plain rectangle
- where: packages/core/src/domains/paths/editablePath.ts:37 (drawsPoseAlone)
- scenario: Open two canvases. Install a scene-scoped painter matching rect marks in the first, and leave the second using the rect fallback. A pose-only mark in the second still renders as a rectangle but classifyPathStorage refuses it because scopedShapeClaims examines the first canvas's painter too. The scene-backed edit lookup has the scene available and should use its painter order.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/editablePath.ts, packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/domains/paths/usePathEdit.ts
- size: design
- cause: scene-backed classification uses a global conservative painter check
- confidence: sure

## Reopening the same path with selected anchors can leave an extension mark selected
- where: packages/core/src/domains/paths/pathEditState.ts:137 (setSelectedAnchors)
- scenario: Select an extension mark on a path, then call the canvas handle's setPathEdit with the same id and anchors [0]. useSceneCanvasPathEdit clears the mark only for a changed id, and the state accepts the anchor set alongside the mark. Delete prioritizes the still-selected mark over anchor 0.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathEditState.ts, packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts
- size: function
- cause: mark exclusivity is enforced by one setter caller only
- confidence: sure

## Removing an extension leaves its invisible mark selected
- where: packages/core/src/domains/paths/pathEditState.ts:154 (setExtensions)
- scenario: Select an extension mark and update the canvas presets so its owner is removed while path edit remains open. The overlay stops drawing the mark, but Delete still takes the selected-mark branch and is disabled because the owner cannot be resolved. Reinstalling the preset revives that old selection. Dropping the owner should clear its mark selection.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/pathEditState.ts
- size: function
- cause: extension replacement retains a selection owned by a removed extension
- confidence: sure

## Files read

packages/core/src/domains/paths/anchorData.ts
packages/core/src/domains/paths/anchorMarkers.ts
packages/core/src/domains/paths/anchorSelectionOp.ts
packages/core/src/domains/paths/anchorUnder.ts
packages/core/src/domains/paths/editablePath.ts
packages/core/src/domains/paths/index.ts
packages/core/src/domains/paths/nodeFrame.ts
packages/core/src/domains/paths/originProjection.ts
packages/core/src/domains/paths/pathEditExtension.ts
packages/core/src/domains/paths/pathEditState.ts

<!-- done: 6 findings, files read: 10 -->

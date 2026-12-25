## Selected anchor fill ignores the configured anchor stroke default
- where: packages/core/src/domains/paths/anchorMarkers.ts:55 (pathOverlayStyleOf)
- scenario: Set only anchorStroke to red and select an anchor. Its border is red, but its fill still uses the theme anchor color even though anchorFillSelected defaults to the anchor stroke color.
- evidence: read
- severity: low
- fix:
- size: line
- cause: selected fill defaults before the stroke override is applied
- confidence: sure

## Splitting a variable-width stroke loses the interpolated width when the base width is omitted
- where: packages/core/src/domains/paths/anchorData.ts:54 (carryWidths)
- scenario: Insert an anchor halfway along a segment between a width-5 anchor and an anchor inheriting the default stroke width of 1. The new anchor should have width 3 to preserve the taper. The blend instead uses NaN as the inherited width and the new anchor renders at width 1.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: width remapping uses a different fallback than vertexWidthFallbackOf
- confidence: sure

## The anchor overlay can combine previews that the node renderer keeps separate
- where: packages/core/src/domains/paths/editablePath.ts:152 (previewedShape)
- scenario: Two ongoing handles list the edited node in previewIds. The first supplies a moved pose and the second supplies data with a different path. publishPreviews.collect keeps the first handle's pose and committed data. The anchor overlay takes the first pose and second path, so its anchors mark geometry the renderer never draws.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/publishPreviews.ts
- size: function
- cause: independent first-answer searches for pose and data
- confidence: sure

## A path-edit extension can return a removal that silently discards its updates
- where: packages/core/src/domains/paths/pathEditExtension.ts:117 (PathEditOther)
- scenario: An extension builds an update for another node and adds remove: true when that node becomes redundant. Its return value can still include path and data. pathEditCommits applies only the deletion and ignores both updates. The type should express removal and update as mutually exclusive variants.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/deps/pathEditCommits.ts
- size: design
- cause: deletion and update fields are independent optional properties
- confidence: sure

## Host-driven target changes reuse the previous path's anchor selection
- where: packages/core/src/domains/paths/pathEditState.ts:104 (createPathEditState)
- scenario: Supply a PathEditHost that owns the editing id and leaves anchor selection to the canvas, as the host contract allows. Select anchor 2 on A, then have the host switch directly to selected node B and notify subscribers. The overlay and edit dep read B's id with A's anchor indices, so Delete can remove anchor 2 on B without selecting it there.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: canvas-owned selection is not associated with the host target id
- confidence: sure

## Path-only preview omits extension data changes and removals
- where: packages/core/src/domains/paths/pathEditExtension.ts:132 (FinishedPathEdit)
- scenario: A finishEdit extension returns an others entry that changes a dependent node's paint data, or removes a dependent node whose constraint no longer applies. The edit commits that change, but the drag preview filters others to entries with a path and discards removals and data, despite FinishedPathEdit promising that the other changes are previewed with the edit.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: the anchor edit preview only carries replacement paths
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

## Inserting an anchor drops interpolated width when the stroke uses its default width
- where: packages/core/src/domains/paths/anchorData.ts:53 (carryWidths)
- scenario: On a straight segment with vertexWidths [5, NaN] and no stroke.width, insert at the midpoint. The unset endpoint renders at width 1, so the new anchor should have width 3. The edit supplies NaN as fallback, making both interpolated sides NaN, and the new anchor renders at width 1.
- evidence: read
- severity: medium
- size: line
- cause: omitted stroke width does not resolve to the renderer's default
- confidence: sure

## Selected anchor fill ignores an overridden anchor stroke
- where: packages/core/src/domains/paths/anchorMarkers.ts:55 (pathOverlayStyleOf)
- scenario: Set anchorStroke to red and leave anchorFillSelected out. Selected markers have red outlines and the theme's anchor fill color even though anchorFillSelected promises to default to the anchor stroke color.
- evidence: read
- severity: low
- size: line
- cause: dependent default resolved before style overrides
- confidence: sure

## A dense Spiro curve loses its point-kind markers
- where: packages/core/src/domains/paths/anchorMarkers.ts:137 (anchorMarkerCommands)
- scenario: Open a Spiro curve with adjacent points of different kinds and zoom out until their markers are less than 8 px apart. Every unselected point in the cluster becomes the same dot, even where the representation expressly supplied a point-kind shape. The public marker contract gives the representation control of those shapes.
- evidence: read
- severity: low
- size: line
- cause: dense marker fallback takes precedence over representation shapes
- confidence: sure

## A different canvas's painter can disable editing a fallback rectangle
- where: packages/core/src/domains/paths/editablePath.ts:37 (drawsPoseAlone)
- scenario: Mount two canvases. Give the first a scoped painter that matches ordinary rect marks, and leave the second using the fallback painter for its rect marks. Those fallback marks stop qualifying for path edit while the first canvas's painter is registered, even though their own renderer still paints them as rectangles.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/editablePath.ts, packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/domains/paths/usePathEdit.ts
- size: design
- cause: path classification uses a cross-scene painter query even on scene-backed routes
- confidence: sure

## The overlay can combine previews the renderer treats as alternatives
- where: packages/core/src/domains/paths/editablePath.ts:153 (previewedShape)
- scenario: Two ongoing handles list the edited node. The first proposes a pose and the second proposes replacement path data. The renderer's publishPreviews collector takes the first proposal for that node as a unit, retaining committed data. The overlay independently picks the first pose and first data and positions anchors on the second proposal's path inside the first proposal's pose.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/editablePath.ts, packages/core/src/canvas/publishPreviews.ts
- size: function
- cause: independent field precedence in the overlay
- confidence: sure

## Rounded paths gain editable anchors when their pose is stretched or skewed
- where: packages/core/src/domains/paths/editablePath.ts:82 (resolveEditablePathOf)
- scenario: Open a data.path rounded rectangle under an affine skew and edit an anchor. pathInWorld uses pathThroughPoseFrame, which expands corner specs into drawn curve segments before path edit reads its anchors. This exposes the tangent endpoints of each fillet in place of the original corner and changes anchor numbering. An edit with tracked origins then remaps any original four-entry paint data using indices from the expanded outline.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/editablePath.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: editable anchor geometry is decoded from a topology-changing draw projection
- confidence: sure

## Document-space path reads include the view's scroll offset
- where: packages/core/src/domains/paths/nodeFrame.ts:98 (shownNodeOf)
- scenario: Scroll a frame containing a rect-backed path and read it with reading set to document. The result shifts with the scroll because sceneViewPoseAdapter applies the offset. Consumers such as the finish-transform context's before reader get a different supposedly committed path when only the view scroll has changed.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/nodeFrame.ts, packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/canvas/deps/pathEditCommits.ts
- size: design
- cause: document pose selection still composes through the view's child frame
- confidence: sure

## A host's target switch carries the selected extension mark to another path
- where: packages/core/src/domains/paths/pathEditState.ts:147 (createPathEditState)
- scenario: With the mode machine owning the path-edit target, select a constraint glyph on path A. Switch the machine to path B directly, or exit and reenter on B, without calling the canvas setters. The host changes the id, but the state still returns A's extension id and mark index. If B has a constraint at that index, the overlay selects it and Delete can remove it without a selection on B.
- evidence: read
- severity: medium
- size: function
- cause: selected mark has no target ownership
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
<!-- done: 8 findings, files read: 10 -->

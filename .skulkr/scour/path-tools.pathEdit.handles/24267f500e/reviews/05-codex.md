## Freezing a handle can still move its opposite handle
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:232 (moveHandle)
- scenario: Edit a cubic path with a smooth anchor at (100,100) and handles at (80,100) and (130,100). Drag the outgoing handle with Shift+Cmd held. The lock returns (130,100), but moveHandleTo sees a smooth anchor and moves the incoming handle to (70,100). The curve changes and commits even though the combined lock is supposed to freeze the handle edit. Dragging back to the starting handle position can cause the same residual edit.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts, packages/path-tools/src/pathEdit/editAnchors/handleDrag.ts
- size: function
- cause: No-op handle coordinates still trigger mirroring.
- confidence: sure

## Releasing an anchor drag can overwrite geometry committed during the drag
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:386 (onEnd)
- scenario: Begin dragging an anchor, then have the host commit a pose change on the same scene node before pointer-up, for example translating the whole path. Release the drag. The action submits a whole polygon built from the press-time path, so the pose change disappears even for anchors untouched by the drag. The commit adapter reads the live node and uses it as the undo value, with no check against the drag's baseline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts
- size: function
- cause: Whole-path commits carry no baseline validation.
- confidence: sure

## A drag snaps an off-center grab to the pointer even with snapping suspended
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:354 (move)
- scenario: Grab an anchor three screen pixels to the right of its center, within hit reach, and drag ten pixels horizontally with Ctrl held to suspend snap. The action submits the pointer position as the anchor's destination, so the anchor travels thirteen pixels. The same offset loss occurs for a freely dragged control handle in moveHandle. The move should preserve the grab offset when no snap or lock applies.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts
- size: function
- cause: The press point is discarded after hit-testing.
- confidence: sure

## Alt-click tests the spiro control polygon for a segment instead of the visible curve
- where: packages/path-tools/src/pathEdit/insertPathAnchor.ts:40 (insertPathAnchorAction)
- scenario: Edit a spiro contour with a visibly bowed section whose midpoint lies more than eight screen pixels from the straight chord between its edit points. Alt-click the visible midpoint. The action declines because segmentUnder tests the straight control polygon. Alt-clicking near the invisible chord instead can insert a point and change the drawn curve despite the command's shape-preserving contract.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/spiro/spiroRepresentation.ts, packages/path-tools/src/spiro/spiroInsertPoint.ts
- size: design
- cause: The action assumes edit-path segments are the displayed segments.
- confidence: sure

## Path previews omit extension data that changes on commit
- where: packages/path-tools/src/pathEdit/editAnchors/preview.ts:84 (createPathEditPreview)
- scenario: Drag an anchor of a path using an extension whose finishEdit updates node data used by the renderer along with the path. The commit pipeline merges that data and the tracked per-anchor patches into the reshaped node, while the preview only stores the finished geometry against the original node. The renderer sees the old data throughout the drag and changes at release, although the preview contract says it shows how the finished edit will commit. The same omission affects data accompanying a linked node's path.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/editAnchorsDep.ts, packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/canvas/deps/pathEditCommits.ts, packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: design
- cause: The finished-frame interface drops data patches and the preview duplicates commit storage.
- confidence: sure

## Files read

packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
packages/path-tools/src/pathEdit/editAnchors/extensionDrags.ts
packages/path-tools/src/pathEdit/editAnchors/handleDrag.ts
packages/path-tools/src/pathEdit/editAnchors/handles.ts
packages/path-tools/src/pathEdit/editAnchors/preview.ts
packages/path-tools/src/pathEdit/editAnchors/symmetry.ts
packages/path-tools/src/pathEdit/enterPathEdit.ts
packages/path-tools/src/pathEdit/insertPathAnchor.ts
packages/path-tools/src/pathEdit/leavePathEdit.ts
packages/path-tools/src/pathEdit/pathEditMarks.ts

<!-- done: 5 findings, files read: 10 -->

## Freezing a handle can still move its opposite handle
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:234 (moveHandle)
- scenario: On an ordinary cubic join with collinear handles of lengths 20 and 40, hold Shift and Ctrl and drag the shorter handle. The lock returns its original position, but moveHandleTo mirrors it exactly, shortening the opposite handle from 40 to 20. The frozen drag should preserve the curve.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: function
- cause: An unchanged target still rebuilds the opposite handle.
- confidence: sure

## Grabbing off center shifts the dragged geometry by the grab offset
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:350 (move)
- scenario: With snapping off, press three pixels to the right of an anchor within its hit region and drag ten pixels right. The anchor and all selected anchors move thirteen pixels. A handle grabbed off center also jumps under the pointer because moveHandle uses the same absolute pointer position.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts
- size: function
- cause: The drag uses the pointer as the point's destination without accounting for where it was grabbed.
- confidence: sure

## A pending handle drag can edit a different path after a target switch
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:295 (editAnchorsAction start)
- scenario: Press anchor 0 of A, switch the open path to B through the path-edit host before moving past the drag threshold, then move. Start decodes anchor 0 against B and moves it. The affordance identifies A, so the stale press should be declined.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: The action checks the flat index but ignores the affordance's node identity.
- confidence: sure

## Path edit previews drop the data changes applied at commit
- where: packages/path-tools/src/pathEdit/editAnchors/preview.ts:76 (createPathEditPreview)
- scenario: Bend a path with per-anchor stroke widths so a straight segment becomes cubic. The commit path uses the tracked origins to remap the width array to the resulting path, while the ghost stores the finished geometry against the original data. Its width array can be dropped for the point-count mismatch. Extension finish patches such as remapped constraint data are also discarded before previewData is computed.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: The preview and commit share the finished geometry but construct stored data separately.
- confidence: sure

## Insert anchor is enabled without a location to insert at
- where: packages/path-tools/src/pathEdit/insertPathAnchor.ts:51 (insertPathAnchorAction enabled)
- scenario: With a path in edit mode, invoke Insert anchor from the action registry with no world point. Its enabled check succeeds, but the invoker immediately returns. Command availability should require a usable insertion point.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: The location is optional in the applicability check and mandatory in the invoker.
- confidence: sure

## An extension startup failure leaves earlier drag sessions open
- where: packages/path-tools/src/pathEdit/editAnchors/extensionDrags.ts:23 (startExtensionDrags)
- scenario: Register the built-in handle-snap extension followed by a custom drag extension whose startup throws. The first extension has already begun its handle snap session, but the caller receives no drag handle and never calls its end callback. Started extensions should be torn down on partial startup failure.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: Startup accumulates resources without unwinding them when a later callback throws.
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

<!-- done: 6 findings, files read: 10 -->

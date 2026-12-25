## A drag can grab an anchor on a different path from the one pressed
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:294 (editAnchorsAction.invoker.start)
- scenario: Press anchor 0 on A, switch the open path to B before crossing the drag threshold, then continue moving. The saved affordance's index is valid on B, so the action selects and edits B's anchor 0. The stale press should be rejected.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/pathAnchors.ts if the press also needs a geometry revision
- size: function
- cause: Press target identity is ignored.
- confidence: sure

## Grabbing an anchor or control off center shifts it by the grab offset
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:351 (move)
- scenario: Press four pixels to the right of an anchor within its hit area, then drag vertically with snapping suspended. The anchor moves right four pixels as well as down. Control drags have the same offset through moveHandle. The point should follow pointer displacement from the press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Absolute pointer position is used as the geometry target without accounting for where the pointer grabbed it.
- confidence: sure

## The angle-lock guide marks positions the handle cannot reach
- where: packages/path-tools/src/pathEdit/editAnchors/handleDrag.ts:51 (lockHandle)
- scenario: With an outgoing handle at (10, 0) from an anchor at (0, 0), hold Shift and move the pointer to (-10, 0). The guide extends left of the anchor while handleAlongItsAngle clamps the handle at the anchor. The guide should show the allowed ray.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The guide uses a two-sided line for a one-sided constraint.
- confidence: sure

## Holding both handle locks can still reshape the curve
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:236 (moveHandle)
- scenario: Drag the outgoing control of a smooth anchor at (0, 0) with incoming control (-20, 0) and outgoing control (10, 0), holding Shift and Ctrl from the start. The locks return (10, 0), then moveHandleTo mirrors that control to (-10, 0), changing the other segment despite the freeze.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: A frozen handle still enters the opposite-control update.
- confidence: sure

## Releasing an anchor drag can overwrite path changes made during the drag
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:386 (editAnchorsAction.invoker.start onEnd)
- scenario: Start dragging on a path, then update that path's geometry through the scene while the pointer is down, such as from a connected inspector or another canvas. Release the drag. The action writes a whole frame derived from the geometry captured at the press, losing the intervening edit even to untouched anchors.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Whole-path commit has no geometry version check or rebase.
- confidence: sure

## Insert anchor is enabled without the position it needs to run
- where: packages/path-tools/src/pathEdit/insertPathAnchor.ts:54 (insertPathAnchorAction.enabled)
- scenario: With a path open, query or invoke Insert anchor from the action API without a world point. The enabled predicate succeeds, but run returns immediately. It should require a position that resolves to an insertable segment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Enabled skips the segment check when the required point is absent.
- confidence: sure

## The path preview loses per-anchor stroke widths while thinning anchors
- where: packages/path-tools/src/pathEdit/editAnchors/preview.ts:85 (createPathEditPreview)
- scenario: Use Sand to sweep away an interior anchor on a path with different stroke widths at each anchor. The ghost stores the shortened geometry using the original data without remapping widths. On release, the commit remaps the widths using the tracked origins, so the ghost can display the wrong stroke.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/interactions/actions/editAnchorsDep.ts
- size: design
- cause: The preview and commit use different geometry-to-data preparation.
- confidence: sure

## A stale constraint selection can delete a different constraint after undo
- where: packages/path-tools/src/pathEdit/pathEditMarks.ts:32 (selectedMarkDelete)
- scenario: Start with constraint A, add B, and select A by clicking its mark after an edit that inserted or removed a preceding constraint. Undo the list edit with the path still open. The selection stores only its owner and old index, so Delete can resolve that index to a different constraint in the restored list.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts, packages/core/src/domains/paths/pathEditState.ts
- size: design
- cause: Mark indices are retained across changes to their underlying list.
- confidence: likely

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

<!-- done: 8 findings, files read: 10 -->

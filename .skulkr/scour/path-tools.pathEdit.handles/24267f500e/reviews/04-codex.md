## Anchor and control drags lose the pointer's grab offset
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:351 (editAnchorsAction.invoker.start)
- scenario: With snapping suspended, grab an anchor at world x=100 by pressing at x=104 inside its hit radius, then move horizontally to x=124. The anchor moves 24 units instead of 20 because the drag sends the absolute pointer position to the snap session and subtracts the anchor center. An unlocked handle grabbed off-center likewise moves its center directly under the pointer.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: pointerdown-to-point offset discarded
- confidence: sure

## Holding both handle locks can reshape an asymmetric smooth anchor
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:231 (moveHandle)
- scenario: At a smooth anchor with collinear handles 10 and 30 units long, drag the 10-unit handle while holding Shift and Ctrl. The lock returns that handle's original point, but moveHandleTo still mirrors the opposite handle to 10 units and the action commits the changed curve. Both locks together are documented to freeze the drag.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: frozen handle still runs the mirror mutation
- confidence: sure

## A later extension's startup failure skips cleanup for earlier extensions
- where: packages/path-tools/src/pathEdit/editAnchors/extensionDrags.ts:23 (startExtensionDrags)
- scenario: Register two path-edit extensions. The first opens a drag session and returns an end callback. If the second throws while starting, the function exits before returning the first session and no action handle exists to close it.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: partial startup has no rollback
- confidence: sure

## A snap teardown error skips every extension's teardown
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:359 (editAnchorsAction.invoker.start)
- scenario: A consumer snap session throws from end during commit or cancellation. Cleanup exits before calling any path-edit drag extension's end callback, leaving any resources the extensions acquired still active.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unprotected sequential cleanup
- confidence: sure

## A stale affordance can drag a different anchor after a path edit
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:303 (editAnchorsAction.invoker.start)
- scenario: Press anchor 2 on a four-anchor path, then let a document update insert an anchor before it before the pointer crosses the drag threshold. The dispatcher retains the pointerdown affordance. Index 2 still exists, so the validation accepts it and moves the anchor now occupying that slot. The drag should decline the stale hit or resolve the original anchor.
- evidence: read
- severity: medium
- fix: packages/core/src canvas affordance producer, packages/routing/src dispatcher press handling
- size: design
- cause: index validation checks only existence in current geometry
- confidence: sure

## Insert-anchor claims clicks that the path extension rejects
- where: packages/path-tools/src/pathEdit/insertPathAnchor.ts:51 (insertPathAnchorAction.enabled)
- scenario: Install a path-edit extension that refuses topology changes through finishEdit and Alt-click the middle of an editable segment. The pen-add cursor appears and the binding claims the click, but commitAnchorFrame rejects the split. Availability should reflect whether the split can commit.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: availability checks segment proximity only
- confidence: sure

## Constraint-link removals are missing from the drag preview
- where: packages/path-tools/src/pathEdit/editAnchors/preview.ts:122 (createPathEditPreview)
- scenario: Move a linked anchor so the link's constraint can no longer be remapped. finishLinkedEdit can return remove: true for the link node. The commit applies that removal, but the preview only lists the edited node and other nodes with paths, so the link stays visible during the drag.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/interactions/actions/editAnchorsDep.ts
- size: design
- cause: preview frame represents geometry changes only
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

<!-- done: 7 findings, files read: 10 -->

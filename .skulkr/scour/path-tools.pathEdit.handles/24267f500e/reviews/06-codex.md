## Double-click release can open a different path from the press
- where: packages/path-tools/src/pathEdit/enterPathEdit.ts:64 (enterPathEditAction)
- scenario: Double-click near the shared edge of two editable shapes and drift across the edge before releasing the second click → the binding and its enabled check accept the press on the first shape, but the action opens the second shape. If the release lands outside both shapes with no selection, the accepted gesture opens nothing.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/actionParamSchema.ts
- size: line
- cause: the gate uses the double-click press position and the immediate invocation uses the release position
- confidence: sure

## A handle drag with both locks held can reshape the opposite curve
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:234 (moveHandle)
- scenario: Insert an anchor away from the midpoint of a cubic, giving it collinear controls of unequal length. Hold Shift and Ctrl or Cmd while dragging one control → the grabbed control stays fixed, but moveHandleTo replaces the opposite control with an equal-length reflection, changing the path even though both locks freeze the drag.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: function
- cause: a frozen control is still passed through smooth-handle mirroring
- confidence: sure

## Anchor drags include the initial hit offset in the translation
- where: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:354 (editAnchorsAction)
- scenario: With snapping suspended, grab a selected anchor a few pixels to the right of its center, then drag straight down → the selected anchors move down and also shift right by the initial grab offset. A vertical pointer translation should apply the same vertical translation to the selected anchors.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: function
- cause: the pointer's world position is used as the anchor destination with no subtraction of the drag's press offset
- confidence: sure

## Starting a later extension can strand an earlier extension's drag session
- where: packages/path-tools/src/pathEdit/editAnchors/extensionDrags.ts:23 (startExtensionDrags)
- scenario: Install the built-in handle snap extension followed by a consumer extension whose drag initialization throws on a handle press → handle snap has already begun its snap session, but the action never returns an ongoing handle and the earlier session's end callback is lost. A failed start should unwind each drag it already opened.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEdit/editAnchors/extensionDrags.ts
- size: function
- cause: extension initialization has no rollback
- confidence: sure

## Path edit previews omit data changes included in the commit
- where: packages/path-tools/src/pathEdit/editAnchors/preview.ts:85 (createPathEditPreview)
- scenario: Install a path-edit extension whose finishEdit returns a different fill when a dragged anchor crosses a boundary. The ghost keeps the old fill because it only stores the finished path. The commit merges the fill patch and changes color at release, although the same completed edit should already be visible in flight.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/interactions/actions/editAnchorsDep.ts, packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: design
- cause: the finished preview contract carries geometry only and the preview stores it separately from commit preparation
- confidence: likely

## An undone constraint still enables the Delete binding
- where: packages/path-tools/src/pathEdit/pathEditMarks.ts:37 (selectedMarkDelete)
- scenario: Add a constraint, click its mark, and undo the addition. The selected mark index remains, so canDeleteSelectedMark enables Delete even though the constraints extension's deleteMark exits on the now-out-of-range index. Delete consumes the stale selection without deleting anything.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/constraintsExtension.ts
- size: design
- cause: deletion eligibility checks only the owner and never validates the selected index against the live marks
- confidence: likely

## Insert Anchor is enabled for invocations with no insertion point
- where: packages/path-tools/src/pathEdit/insertPathAnchor.ts:54 (insertPathAnchorAction)
- scenario: With a path open, query and trigger Insert Anchor from a keyboard or command surface without passing a world point → the action is enabled, but the invoker returns before trying to insert. A point-free invocation should be unavailable unless an explicit point is supplied in the parameters.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEdit/insertPathAnchor.ts
- size: line
- cause: the enabled check treats a missing point as a successful segment hit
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

<!-- done: 7 findings, files read: 10 -->

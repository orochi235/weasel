## Paint commit can skip a child that stopped inheriting during the gesture
- where: packages/editing/src/actions/edit/createPaintAction.ts:185 (createPaintAction onEnd)
- scenario: Start Set Fill on a red group and its inheriting child. During the gesture another edit gives the child an explicit yellow fill. Commit blue. The parent turns blue but the child stays yellow because the start-time inheritance link still suppresses the child's write. Both current targets should turn blue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebase refreshes paint but retains stale inheritance edges
- confidence: sure

## Painting an inherited unpainted stroke discards its authored width and dash
- where: packages/editing/src/actions/edit/paintInheritance.ts:20 (paintBaseOf)
- scenario: A group has a stroke record with width 8 and dash settings but no paint, and its child inherits stroke. Set Stroke on the child alone. The inherited rendering value is null, so the child gets a new width-1 stroke without the dash settings, although Set Stroke preserves those attributes when adding paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uses resolved drawn paint as the authored edit base
- confidence: sure

## Ungrouping two nested groups moves the inner members above unrelated siblings
- where: packages/editing/src/actions/edit/group.ts:201 (ungroupOps)
- scenario: The root order is Outer, Cover, and Outer contains Inner, which contains a mark overlapping Cover. Select both groups using deep selection and ungroup. The mark lands after Cover and paints over it. Inner is absent from the root sibling list used to compute its destination, so its members append instead of replacing Outer at its original stacking position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination anchor is taken from the dissolved inner group
- confidence: sure

## Ungrouping removes the appearance of children that inherit the group's paint
- where: packages/editing/src/actions/edit/group.ts:206 (ungroupOps)
- scenario: A red group at the root contains a mark with `fill: 'inherit'`. Ungroup it. The mark keeps its pose but goes from red to unfilled because it still requests inherited paint after its only paint source is removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reparent preserves pose but drops the inherited paint source
- confidence: sure

## Grouping inheriting members under a new default group makes their paint disappear
- where: packages/editing/src/actions/edit/group.ts:107 (groupAction run)
- scenario: Enter a red group, select its two marks with `fill: 'inherit'`, and group them on a canvas with the default group data. Both marks lose their red fill. The new intermediate group's missing fill terminates inheritance, so it needs to preserve the paint the existing container supplied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the default inserted container interrupts the inheritance chain
- confidence: sure

## A paint gesture attempts to write targets that became locked after it started
- where: packages/editing/src/actions/edit/createPaintAction.ts:185 (createPaintAction onEnd)
- scenario: Start a color edit and lock the target through the scene API before committing the edit. The commit still submits setData, which the standard scene mutation refuses. A custom applyOps hook also receives the forbidden write. The commit should recheck the lock before sending operations.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: target lock check runs only at start
- confidence: sure

## Duplicate offsets the copy's pose while leaving its stored path at the source
- where: packages/editing/src/actions/edit/duplicate.ts:51 (copySelection)
- scenario: Duplicate a path on a canvas using PATH_GEOMETRY_PROJECTION, as WeaselDraw does. A drag or nudge applies the translation to both the pose and the frame-space data.path. Duplicate changes the copy's pose but copyOps retains the source data, so the copy's stored anchors no longer agree with its offset pose.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/copySubtree.ts, packages/editing/src/actions/transformAgain/action.ts
- size: design
- cause: copy callback only translates the pose and omits geometry projection
- confidence: sure

## Duplicate and nudge use different leaders for the same 3D selection
- where: packages/editing/src/actions/edit/duplicate.ts:54 (copySelection)
- scenario: Select two 3D objects at different projected depths, selecting the frontmost-in-paint-order object first. A nudge uses that first operand's camera-plane translation. Duplicate takes its lead from copyOps, which visits roots back to front, so the same requested screen delta resolves to the other object's world translation. The copy offset should follow the same leader as a move, as the action's comment promises, while inserts can still follow paint order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: paint-ordered insertion also chooses the motion leader
- confidence: sure

## Select All leaves an out-of-scope selection when the current view has no selectable nodes
- where: packages/editing/src/actions/edit/selectAll.ts:41 (selectAllAction run)
- scenario: Select artwork in one canvas view, then invoke Select All in a sibling view over the same shared selection where the selected artwork's layer is excluded and no other layer has eligible nodes. The computed replacement is empty, but the command leaves the other view's artwork selected. A subsequent Delete can still act on that stale selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty replacement is discarded
- confidence: sure

## Files read

packages/editing/src/actions/edit/colorPaintState.ts
packages/editing/src/actions/edit/createPaintAction.ts
packages/editing/src/actions/edit/deselect.ts
packages/editing/src/actions/edit/duplicate.ts
packages/editing/src/actions/edit/group.ts
packages/editing/src/actions/edit/ingest.ts
packages/editing/src/actions/edit/nudge.ts
packages/editing/src/actions/edit/paintActionTestUtils.ts
packages/editing/src/actions/edit/paintInheritance.ts
packages/editing/src/actions/edit/selectAll.ts
packages/editing/src/actions/edit/setFill.ts
packages/editing/src/actions/edit/setFillOpacity.ts
packages/editing/src/actions/edit/setStroke.ts
packages/editing/src/actions/edit/setStrokeOpacity.ts
packages/editing/src/actions/edit/setStrokeWidth.ts
packages/editing/src/actions/edit/setVertexColor.ts

<!-- done: 9 findings, files read: 16 -->

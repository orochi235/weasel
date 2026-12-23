## Paint commit uses inheritance links from before a reparent
- where: packages/editing/src/actions/edit/createPaintAction.ts:185 (onEnd)
- scenario: Select a red group and a child inheriting its fill, start changing the fill to blue, then reparent the child under another red group during the gesture. Commit rebases the child to red but still sees the original group as its selected paint source, so it skips writing blue to the child and leaves it red.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/createPaintAction.ts
- size: function
- cause: stale inheritance links after rebase
- confidence: sure

## Ungroup drops the paint that children inherit from the dissolved group
- where: packages/editing/src/actions/edit/group.ts:203 (ungroupOps)
- scenario: Ungroup a red-filled group containing a mark with fill set to 'inherit'. The mark keeps its world pose but is reparented with its inheritance declaration intact. At the root the fill resolves to none, so the formerly red mark can disappear. Its appearance should survive ungrouping.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/group.ts
- size: function
- cause: reparent preserves pose but discards the paint source
- confidence: sure

## Grouping an inheriting mark can erase its fill
- where: packages/editing/src/actions/edit/group.ts:115 (groupAction)
- scenario: Inside an entered red-filled group, group two marks whose fills are 'inherit', using the default group data. Inserting the new empty-data group between the marks and the red source makes their fill resolve to none because an undefined field stops the inheritance walk. Grouping should preserve the marks' appearance.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/group.ts
- size: function
- cause: inserted group interrupts paint inheritance
- confidence: sure

## Select All can select a group whose deletion removes hidden artwork
- where: packages/editing/src/actions/edit/selectAll.ts:37 (selectAllAction)
- scenario: Hide an unlocked mark inside a group that also holds a visible mark, leave the group, then press Cmd+A and Delete. Select All checks the group's visibility and selects it. Delete removes its whole subtree, including the hidden mark Select All promises to protect.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/selectAll.ts
- size: design
- cause: selection visibility check ignores descendants that deletion reaches
- confidence: sure

## Paint previews mask concurrent edits to other data fields
- where: packages/editing/src/actions/edit/createPaintAction.ts:110 (refreshPreviews)
- scenario: Start a fill-opacity drag on a mark with a black stroke, then change its stroke to red through the scene while the drag is still open. Subsequent preview frames still supply the full start snapshot with the black stroke, replacing the mark's live data. The red stroke only appears when the preview ends, even though the fill action owns only the fill.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/createPaintAction.ts
- size: function
- cause: full start data reused for preview frames
- confidence: sure

## Duplicate is enabled when the scene forbids inserting the copies
- where: packages/editing/src/actions/edit/duplicate.ts:113 (duplicateAction)
- scenario: Select a mark, then lock its layer while it is still selected. Duplicate stays enabled because the selection contains content, but it inserts the copy on that same locked layer and the scene refuses the insert. A child kept selected under a newly locked parent hits the same mismatch.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/duplicate.ts
- size: function
- cause: enablement omits insertion locks
- confidence: sure

## An open paint gesture can write to a replacement node with the same ID
- where: packages/editing/src/actions/edit/createPaintAction.ts:121 (rebase)
- scenario: Start dragging a fill control for a mark, then remove the mark and insert a replacement with the same document ID before releasing the control. The commit reads the replacement by ID and applies the old gesture to it. The gesture should edit the node it started on, so replacing that node should invalidate that target.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/createPaintAction.ts
- size: function
- cause: target tracking uses IDs without scene incarnations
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

<!-- done: 7 findings, files read: 16 -->

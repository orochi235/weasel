## Move group and Turn group throw after the group is locked
- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:100 (StoatEditor)
- scenario: Lock the group row or the boxes layer, then click Move group or Turn group. Both controls remain enabled and call setPose on an effectively locked node, which throws. The controls should be disabled while the group cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: function
- cause: toolbar ignores effective scene locks
- confidence: sure

## A single Paint order solo gesture produces multiple undo entries
- where: apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:41 (TreePanel)
- scenario: Alt-click the backdrop layer's visibility checkbox in the initial scene. LayerList supplies one change record covering the other visible rows, but write applies each changed flag as a separate scene edit. The Chapter 6 undo count jumps by several and one undo cannot restore the pre-click state. The same issue affects solo lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
- size: function
- cause: multi-row gesture writes outside a scene batch
- confidence: sure

## Delete box stays available when its target is locked
- where: apps/guide-stoat/src/steps/06-ops/Stoat.tsx:124 (StoatEditor)
- scenario: Add a box, lock its row in Paint order, then click Delete box. The count-based disabled check still permits deleteBox, which selects the newest box and applies a delete to the locked node. The edit is refused with an exception. The button should reflect whether its target can be removed.
- evidence: read
- severity: medium
- size: function
- cause: delete availability checks count only
- confidence: sure

## Recolor remains enabled when a visible box is locked
- where: apps/guide-stoat/src/steps/06-ops/Stoat.tsx:125 (StoatEditor)
- scenario: Lock the Work row and click Recolor. The helper includes Work in its setData batch, so the scene refuses the write, rolls back the batch, and throws from the click handler. The toolbar should offer recoloring only when the operation can proceed.
- evidence: read
- severity: medium
- size: function
- cause: recolor availability ignores locked targets
- confidence: sure

## Add box throws when the boxes layer is locked
- where: apps/guide-stoat/src/steps/06-ops/Stoat.tsx:123 (StoatEditor)
- scenario: Lock the boxes layer while the added row still has room, then click Add box. The button is enabled because only slot capacity is checked, but the first scene.add targets the locked layer and throws. Locking that layer should make Add box unavailable.
- evidence: read
- severity: medium
- size: line
- cause: add availability ignores the destination layer lock
- confidence: sure

## The resize seam stops following the pointer when the sidebar runs out of room
- where: apps/guide-stoat/src/steps/05-tree/Stoat.css:15 (.stoat-stage)
- scenario: In a 900px-wide chapter frame, drag the sidebar seam left to widen the sidebar. Once the canvas, seam, and sidebar exceed the frame width, the stage's auto margin reaches zero and neither the canvas nor the sidebar can shrink. The seam stays in place while the sidebar grows beyond the frame's right edge. The seam should follow the drag within the space available in the frame.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/05-tree/Stoat.tsx, apps/guide-stoat/src/steps/06-ops/Stoat.css, apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: function
- cause: fixed resize limits ignore the available frame width
- confidence: sure

## Files read

apps/guide-stoat/src/steps/02-scene/Stoat.tsx
apps/guide-stoat/src/steps/03-view/PageCaption.tsx
apps/guide-stoat/src/steps/03-view/Stoat.css
apps/guide-stoat/src/steps/03-view/Stoat.tsx
apps/guide-stoat/src/steps/04-paint/PageCaption.tsx
apps/guide-stoat/src/steps/04-paint/Stoat.css
apps/guide-stoat/src/steps/04-paint/Stoat.tsx
apps/guide-stoat/src/steps/04-paint/drawBox.ts
apps/guide-stoat/src/steps/05-tree/PageCaption.tsx
apps/guide-stoat/src/steps/05-tree/Stoat.css
apps/guide-stoat/src/steps/05-tree/Stoat.tsx
apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
apps/guide-stoat/src/steps/05-tree/drawBox.ts
apps/guide-stoat/src/steps/06-ops/PageCaption.tsx
apps/guide-stoat/src/steps/06-ops/Stoat.css
apps/guide-stoat/src/steps/06-ops/Stoat.tsx
apps/guide-stoat/src/steps/06-ops/TreePanel.tsx
apps/guide-stoat/src/steps/06-ops/drawBox.ts

<!-- done: 6 findings, files read: 18 -->

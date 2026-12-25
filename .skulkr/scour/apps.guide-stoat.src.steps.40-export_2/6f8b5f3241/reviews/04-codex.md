## Overview resize bypasses Stoat's minimum box size
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:314 (StoatEditor)
- scenario: Select a box and shrink it using a resize handle in the overview. Both canvases edit the same scene, but only the main canvas supplies the resize behavior that enforces 60 by 40, so the overview can commit a box smaller than Stoat's limit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: line
- cause: missing select tool options on the second canvas
- confidence: sure

## Deleting an earlier added box makes the next box reuse a surviving label
- where: apps/guide-stoat/src/steps/40-export/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add another box. One added box remains, so the new box also receives the label Box 2.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: function
- cause: using the live box count as a sequence number
- confidence: sure

## Add box stays enabled when the lane is locked
- where: apps/guide-stoat/src/steps/40-export/edits.ts:32 (canAddBox)
- scenario: Lock the empty Lane in the tree and press B. The command passes its capacity check, then scene.add rejects insertion under the locked lane. It should refuse with a reason before starting the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: line
- cause: capacity checked without effective lock state
- confidence: sure

## One locked box makes Recolor fail for the entire document
- where: apps/guide-stoat/src/steps/40-export/edits.ts:59 (recolor)
- scenario: Lock Work in the tree and run Recolor. The command stays available and includes a setData operation for Work. The scene rejects the locked write and rolls back the batch. The command should either rotate the editable fills or refuse upfront with a reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: function
- cause: unfiltered targets in an unconditional command
- confidence: sure

## The history color slider attempts to repaint locked Start
- where: apps/guide-stoat/src/steps/40-export/edits.ts:79 (setBoxColor)
- scenario: Lock Start through the tree, then drag Start's color slider. The handler still calls scene.update on Start, which throws for the locked node. The slider should refuse the edit cleanly.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/toolbars.tsx
- size: line
- cause: role checked without effective lock state
- confidence: sure

## Connect snaps to boxes that the drop picker cannot see
- where: apps/guide-stoat/src/steps/40-export/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in the tree and drag a connection from Start toward Work's former center. The center source still offers Work from renderOrderNodes and drawnBox still resolves its pose. The drag can show a center snap there, but the visible-node pick on release cannot link to Work. Hidden boxes should offer no snap target.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/centers.ts
- size: function
- cause: pose lookup used as a visibility check
- confidence: sure

## A non-box hit can block a connection to a box below it
- where: apps/guide-stoat/src/steps/40-export/connect.ts:62 (connectAction)
- scenario: Drop a picture over part of a target box, then drag a connection onto that covered part with snapping suspended. The picker returns the picture after excluding only the source and links, and boxAt returns null even though a box lies under that point. The helper promises the topmost box under the point.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: line
- cause: role filtering after a single-best pick
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/Stoat.tsx
apps/guide-stoat/src/steps/40-export/StylePanel.tsx
apps/guide-stoat/src/steps/40-export/TreePanel.tsx
apps/guide-stoat/src/steps/40-export/arrange.ts
apps/guide-stoat/src/steps/40-export/centers.ts
apps/guide-stoat/src/steps/40-export/clipboard.ts
apps/guide-stoat/src/steps/40-export/commands.ts
apps/guide-stoat/src/steps/40-export/connect.ts
apps/guide-stoat/src/steps/40-export/cursors.ts
apps/guide-stoat/src/steps/40-export/document.ts
apps/guide-stoat/src/steps/40-export/drawBox.ts
apps/guide-stoat/src/steps/40-export/edits.ts

<!-- done: 7 findings, files read: 12 -->

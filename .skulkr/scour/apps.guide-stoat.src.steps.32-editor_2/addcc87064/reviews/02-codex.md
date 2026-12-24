## A hidden box can capture a connection snap
- where: apps/guide-stoat/src/steps/32-editor/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in the tree, then drag a connection from Start past Work's former center. The center source still offers Work's position because render order includes hidden nodes and drawnBox only computes its geometry. The line snaps to empty space, where the release picker cannot find Work. Hidden boxes should offer no connection targets.
- evidence: read
- severity: medium
- size: line
- cause: render order used without a visibility check
- confidence: sure

## A non-box hit can block a connection to a box underneath
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:62 (connectAction.start, boxAt)
- scenario: Drop a picture so it covers the center of Work. With snapping on, drag from Start and release on an exposed part of Work within the center's snap reach. The preview snaps to Work's center, but the final pick returns the picture, so no link is created. Box targeting should agree with the snap target and search through non-box hits.
- evidence: read
- severity: medium
- size: function
- cause: role checked after the single-best pick
- confidence: likely

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:59 (useCommands)
- scenario: Lock Done or its group in the tree, then choose Recolor from the menu. The command stays enabled and recolor creates a setData op for every box, including Done. The scene's update guard refuses the locked write, so the command fails instead of refusing before execution or recoloring eligible boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: function
- cause: recolor targets ignore effective locks
- confidence: sure

## An earlier Open can overwrite a newer document
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:42 (useCommands)
- scenario: Choose a saved document with a large embedded picture, then invoke New while the file's asynchronous text read is pending. New loads immediately, but the earlier Open later replaces it and its history. The later document command should win.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/file.ts
- size: function
- cause: asynchronous load commits without a request validity check
- confidence: sure

## The overview omits the main canvas's minimum resize limits
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:300 (StoatEditor)
- scenario: Resize Work on the main canvas and its size stops at the configured 60 by 40 minimum. Resize the same box from the overview and its shared scene can receive smaller dimensions because the overview does not get DRAG_OPTIONS. Both editing views should enforce the same minimum.
- evidence: read
- severity: medium
- size: line
- cause: resize options supplied to only one canvas
- confidence: sure

## A successful paste leaves a previous omission on the status line
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:200 (StoatEditor)
- scenario: Copy and paste a link without its endpoints, then copy and successfully paste Start. The omission callback only runs when nodes were omitted, so the previous warning stays visible after the successful paste. The status should reflect the current paste.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/clipboard.ts
- size: function
- cause: status only updates on omission
- confidence: sure

## Add box remains available when its lane is locked
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:174 (StoatEditor)
- scenario: Lock the opening lane in the tree while it has a free slot, then press B. The enabled predicate checks capacity but still allows the action, which attempts to add a child under the locked lane. The action should refuse up front with the lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: function
- cause: eligibility checks capacity without checking the destination lock
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/StylePanel.tsx
apps/guide-stoat/src/steps/32-editor/TreePanel.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/centers.ts
apps/guide-stoat/src/steps/32-editor/clipboard.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/cursors.ts
apps/guide-stoat/src/steps/32-editor/document.ts
apps/guide-stoat/src/steps/32-editor/drawBox.ts

<!-- done: 7 findings, files read: 11 -->

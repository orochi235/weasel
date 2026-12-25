## The Start color slider reports blue for a gradient
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:223 (StoatEditor)
- scenario: Run Recolor from the opening scene. Done's gradient transfers to Start, but the slider thumb and its accessible value both report the first solid blue. Deleting Start also leaves the slider active even though its writes do nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absent and out-of-palette colors map to the first valid choice
- confidence: sure

## The overview can resize a box below the main canvas's minimum
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:284 (StoatEditor)
- scenario: Select Start and shrink it with the overview's resize handles. The overview edits the same scene with the same editing preset, but omits the main canvas's selectTool options. A resize that stops at 60 by 40 on the main canvas can continue in the overview.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize behavior supplied to only one editable view
- confidence: sure

## Modified clicks on the connection handle have no consumer
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:112 (connectContribution)
- scenario: Hold Shift or Ctrl in preparation for a constrained or unsnapped connection, then press and release the handle without moving far enough to drag. The exclusive handle claims the press, but its only click binding requires no modifiers, leaving the claimed click unhandled and producing the development warning the grab action exists to avoid.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click binding omits the drag's modifier policy
- confidence: sure

## Connection drags snap to hidden boxes
- where: apps/guide-stoat/src/steps/19-snapping/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order, then drag from Start's connection handle near Work's former center. The source still offers that center and can show a snap mark there. Releasing cannot pick the hidden Work, so the apparent target does not produce a connection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scene paint order includes hidden nodes and the source omits the visibility gate
- confidence: sure

## Add box stays enabled when the boxes layer is locked
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:166 (StoatEditor)
- scenario: Lock the boxes layer from Paint order while slots are free, then click Add box or press B. The command still passes its enabled check and attempts to insert into the locked layer, where the scene refuses the mutation. The toolbar should show the command as unavailable with the lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/edits.ts
- size: function
- cause: command availability checks only slot capacity
- confidence: sure

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/19-snapping/edits.ts:48 (recolor)
- scenario: Lock Start using its Paint order row and run Edit → Recolor. Start still enters the rotation and gets a setData write. The scene rejects writes to locked nodes, so the command cannot complete the advertised rotation even though the menu offers it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/commands.ts
- size: function
- cause: palette rotation ignores effective locks
- confidence: sure

## A slow Open can replace the document chosen by a later Open
- where: apps/guide-stoat/src/steps/19-snapping/file.ts:29 (openFromFile)
- scenario: Choose a saved document whose file read is slow, then click Open and choose another document once the first picker closes. The second read can finish first. When the original read finishes, it overwrites the second document, its history, and its status. Only the latest Open should be able to install its result.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/commands.ts
- size: function
- cause: concurrent file reads commit in completion order
- confidence: sure

## Files read
apps/guide-stoat/src/steps/19-snapping/ActionButton.tsx
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/DispatchLog.tsx
apps/guide-stoat/src/steps/19-snapping/HistoryPanel.tsx
apps/guide-stoat/src/steps/19-snapping/PageCaption.tsx
apps/guide-stoat/src/steps/19-snapping/SelectionList.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.css
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/TreePanel.tsx
apps/guide-stoat/src/steps/19-snapping/arrange.ts
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/commands.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/edits.ts
apps/guide-stoat/src/steps/19-snapping/file.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/menus.ts
apps/guide-stoat/src/steps/19-snapping/paint.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/19-snapping/tools.ts
<!-- done: 7 findings, files read: 22 -->

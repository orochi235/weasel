## Recolor attempts to edit locked boxes
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:48 (recolor)
- scenario: Lock the opening group in Paint order and choose Recolor. Its children are still in render order, so the batch attempts to update their data, which the scene rejects. The command should respect the lock and either operate on eligible boxes or disable itself.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/commands.ts
- size: function
- cause: render order used as edit eligibility
- confidence: sure

## The Start color slider attempts writes after Start is locked
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)
- scenario: Lock Start in Paint order and move the Start color slider. The setter checks the role and calls scene.update, which throws for a locked node. The slider should be disabled and the setter should refuse the write.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: missing effective lock check
- confidence: sure

## Add box remains available on a locked boxes layer
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:30 (addBox)
- scenario: Lock the boxes layer before filling the row, then press B. The enabled predicate sees a free slot and invokes scene.add on the locked layer, which throws. The action should report the layer lock and decline the insert.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: slot availability omits destination lock
- confidence: sure

## A slow file read can overwrite a later Open
- where: apps/guide-stoat/src/steps/20-schemas/file.ts:29 (openFromFile)
- scenario: Choose a large saved scene and, while its contents are still being read, open a smaller scene. The smaller file can load first, then the earlier read replaces its document, undo history, and status. The last chosen file should win, as it does in chapter 11's Open implementation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/commands.ts
- size: function
- cause: overlapping opens have no request ordering
- confidence: sure

## Hidden boxes can capture connection snaps
- where: apps/guide-stoat/src/steps/20-schemas/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work using Paint order, then drag a connection near its former center. Render order still contains Work and the drawn-box reader measures its pose, so its center can attract the pointer and show a snap mark even though the hit picker cannot connect to Work. Hidden boxes should offer no center targets.
- evidence: read
- severity: medium
- size: line
- cause: center source omits effective visibility
- confidence: sure

## Canceling the Start color drag can replace its gradient
- where: apps/guide-stoat/src/steps/20-schemas/edits.ts:68 (setBoxColor)
- scenario: Recolor once to move Done's gradient to Start, then drag Start's color slider and press Escape. The slider's starting thumb is the fallback palette index zero. Its rollback sends that index through the setter, leaving a solid blue fill instead of restoring the gradient and canceling the history edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: design
- cause: rollback retains a palette index instead of the original fill
- confidence: sure

## A non-box hit can mask a box under the connection endpoint
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:50 (boxAt)
- scenario: Connect two boxes, select the resulting link and bring it to the front using Arrange, then connect from another box to an endpoint box. A release on the foreground link where it crosses the target box, including at the target center, returns the link as the first hit and drops the connection. The action's stated topmost-box pick should continue through non-box hits.
- evidence: read
- severity: low
- size: function
- cause: role filtering happens after single-hit selection
- confidence: likely

## Files read

apps/guide-stoat/src/steps/20-schemas/TreePanel.tsx
apps/guide-stoat/src/steps/20-schemas/arrange.ts
apps/guide-stoat/src/steps/20-schemas/centers.ts
apps/guide-stoat/src/steps/20-schemas/commands.ts
apps/guide-stoat/src/steps/20-schemas/connect.ts
apps/guide-stoat/src/steps/20-schemas/drawBox.ts
apps/guide-stoat/src/steps/20-schemas/edits.ts
apps/guide-stoat/src/steps/20-schemas/file.ts
apps/guide-stoat/src/steps/20-schemas/handle.ts
apps/guide-stoat/src/steps/20-schemas/menus.ts
apps/guide-stoat/src/steps/20-schemas/paint.ts
apps/guide-stoat/src/steps/20-schemas/prefs.ts
apps/guide-stoat/src/steps/20-schemas/preset.ts
apps/guide-stoat/src/steps/20-schemas/rulers.ts
apps/guide-stoat/src/steps/20-schemas/tools.ts

<!-- done: 7 findings, files read: 15 -->

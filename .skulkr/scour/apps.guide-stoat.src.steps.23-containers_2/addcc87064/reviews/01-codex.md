## A non-box hit can prevent connecting to a box underneath it
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:51 (boxAt)
- scenario: Put a link across the center of a destination box and bring a second connection onto the same center. If the link is above the box in paint order, the preview can snap to the center but releasing rejects the link hit and never looks for the box underneath. The target lookup should find the topmost box.
- evidence: read
- severity: medium
- size: function
- cause: role filter applied after single-hit picking
- confidence: sure

## A connection can commit after its source is deleted
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:77 (connectAction)
- scenario: Start a connection and delete the source through another editor control while keeping the drag active. Releasing over a destination can still add a link with a missing source ID. The action should abort when the source disappears.
- evidence: read
- severity: low
- size: line
- cause: source existence checked only at drag start
- confidence: likely

## Add box stays enabled when the lane is locked
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:31 (canAddBox)
- scenario: Lock the empty lane in Paint order, then click Add box. The availability check still allows the command and addBox attempts to insert into a locked parent. The command should be disabled with a lock reason.
- evidence: read
- severity: medium
- size: function
- cause: availability checks capacity alone
- confidence: sure

## Start’s color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:80 (setBoxColor)
- scenario: Lock Start in Paint order and move the Start’s color slider. The handler still enters a batch and calls scene.update on the locked node, which refuses the mutation. The slider should be disabled and the handler should also reject the edit before calling the mutator.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: direct color edit omits lock handling
- confidence: sure

## One locked box can prevent Recolor from editing any box
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:61 (recolor)
- scenario: Lock Work in Paint order and invoke Recolor. Work is included in the change batch with the unlocked boxes and rejects its data write. Recolor should rotate the editable boxes or report why the action is unavailable.
- evidence: read
- severity: medium
- size: function
- cause: recolor operands ignore effective locks
- confidence: sure

## A slow earlier Open can replace the result of a later Open
- where: apps/guide-stoat/src/steps/23-containers/file.ts:29 (openFromFile)
- scenario: Pick a large saved document, then pick a small document while the first file read is pending. If the first read finishes last, it replaces the second document and its history, and its status wins too. The latest Open should control the loaded document and status.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: overlapping asynchronous opens commit in completion order
- confidence: sure

## Resizing an opening box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/23-containers/document.ts:40 (label)
- scenario: Resize Start from 120 to 240 world units wide using its right resize handle. Its label has a fixed 120-wide local pose and the painter centers text in that pose, so the label remains 60 units from the left edge instead of 120. Add box creates the same fixed child pose.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/edits.ts, apps/guide-stoat/src/steps/23-containers/drawBox.ts
- size: design
- cause: child label has no sizing relationship to its parent
- confidence: likely

## Files read

apps/guide-stoat/src/steps/23-containers/arrange.ts
apps/guide-stoat/src/steps/23-containers/centers.ts
apps/guide-stoat/src/steps/23-containers/commands.ts
apps/guide-stoat/src/steps/23-containers/connect.ts
apps/guide-stoat/src/steps/23-containers/document.ts
apps/guide-stoat/src/steps/23-containers/drawBox.ts
apps/guide-stoat/src/steps/23-containers/edits.ts
apps/guide-stoat/src/steps/23-containers/file.ts
apps/guide-stoat/src/steps/23-containers/handle.ts
apps/guide-stoat/src/steps/23-containers/lane.ts
apps/guide-stoat/src/steps/23-containers/menus.ts
apps/guide-stoat/src/steps/23-containers/pages.ts
apps/guide-stoat/src/steps/23-containers/paint.ts
apps/guide-stoat/src/steps/23-containers/prefs.ts
apps/guide-stoat/src/steps/23-containers/preset.ts
apps/guide-stoat/src/steps/23-containers/properties.ts
apps/guide-stoat/src/steps/23-containers/rulers.ts
apps/guide-stoat/src/steps/23-containers/tools.ts

<!-- done: 7 findings, files read: 18 -->

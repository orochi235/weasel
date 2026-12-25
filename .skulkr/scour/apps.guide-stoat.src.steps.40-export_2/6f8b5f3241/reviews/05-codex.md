## The overview crops the built-in large document

- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:226 (StoatEditor)
- scenario: Run Open large document. Even one of its 4,816-unit-wide pages is wider than the 240-pixel overview at the default 10% minimum scale. The overview clips the document instead of showing all ten pages.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: line
- cause: overview fit uses the default minimum zoom
- confidence: sure

## Hidden and collapsed boxes can capture the connection snap

- where: apps/guide-stoat/src/steps/40-export/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide a nearby box in Paint order, or zoom out until a group collapses. Drag a connector near that box's center. The center still competes for the snap and can displace the drop from a visible target. The snap source should offer only boxes the canvas actually draws.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/centers.ts
- size: line
- cause: target collection ignores visibility and the drawn representation
- confidence: sure

## Add box remains enabled when the lane is locked

- where: apps/guide-stoat/src/steps/40-export/edits.ts:32 (canAddBox)
- scenario: Lock the opening lane in Paint order while it still has a free slot and press B. The command passes its enabled check, then scene.add throws because the parent is locked. It should refuse before starting the edit and give the reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: line
- cause: enablement checks capacity without checking effective locks
- confidence: sure

## The Start color slider attempts to update a locked box

- where: apps/guide-stoat/src/steps/40-export/edits.ts:79 (setBoxColor)
- scenario: Lock Start in Paint order and move the Start's color slider. The slider still sends previews and scene.update throws on the locked node. The control should be disabled and the write should refuse safely if the lock changes during an edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/toolbars.tsx
- size: line
- cause: color control and setter omit the lock check
- confidence: sure

## One locked box causes Recolor to fail for the whole document

- where: apps/guide-stoat/src/steps/40-export/edits.ts:59 (recolor)
- scenario: Lock Work and invoke Recolor. The action remains enabled, but the batch includes a setData for Work, which the scene rejects. The batch fails even though the command reports no refusal. Recolor should exclude locked boxes or disable itself with a reason before running.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: function
- cause: the batch includes locked nodes unconditionally
- confidence: sure

## Add box creates content inside a hidden lane

- where: apps/guide-stoat/src/steps/40-export/edits.ts:27 (laneOf)
- scenario: Hide Lane or its page in Paint order and press B. The scene's render order still includes the lane, so the command writes a box into it and uses up a slot with no visible result. Normal insertion rejects effectively hidden containers.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: line
- cause: paint order is used without filtering effective visibility
- confidence: sure

## Canceling the Start color slider can replace the original gradient

- where: apps/guide-stoat/src/steps/40-export/edits.ts:79 (setBoxColor)
- scenario: Recolor twice in the opening document to move Done's gradient through Later to Start. Begin dragging Start's color slider and cancel. The slider represents an unlisted fill as palette index zero and rolls back by sending that index to onInput. The setter writes solid blue where cancel should restore the original gradient and leave no edit in history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/toolbars.tsx
- size: function
- cause: live document writes use a lossy slider value as the rollback state
- confidence: sure

## A successful paste leaves an earlier omission in the status line

- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:209 (StoatEditor)
- scenario: Copy and paste a connector without its boxes, then copy and paste a standalone box. The first paste sets an omission message. The second paste has no omissions, so the clipboard never calls the reporter and the message still describes the earlier paste. The status should describe the latest paste.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/clipboard.ts
- size: function
- cause: paste status changes only when omissions are reported
- confidence: sure

## A click with a snap modifier leaves the connection handle's claim unmatched

- where: apps/guide-stoat/src/steps/40-export/connect.ts:120 (connectContribution)
- scenario: Hold Shift before pressing a connection handle, then release without crossing the drag threshold. The handle claims the pointer and the click binding only matches unmodified gestures, so the dispatcher drops the claimed click and warns in development. The no-op click binding should absorb a click with the same snap modifiers the drag accepts.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/connect.ts
- size: line
- cause: click and drag bindings accept different modifiers on an exclusive handle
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

<!-- done: 9 findings, files read: 12 -->

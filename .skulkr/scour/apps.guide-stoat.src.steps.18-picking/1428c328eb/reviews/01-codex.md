## Deleting an earlier added box makes the next Add box overlap a survivor
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, then delete Box 1. Add box uses the remaining count of one and creates another Box 2 at the surviving Box 2's exact coordinates. It should use the vacant slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: occupancy inferred from count
- confidence: sure

## Drawn and duplicated boxes consume slots in the Add box row
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:25 (addedBoxesOf)
- scenario: Draw four boxes away from the designated row. Add box reports “The row is full” even though the row is empty. The same count shifts the first Add box past unused slots after a single drawing.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: function
- cause: box role used as row membership
- confidence: sure

## Deeply nested boxes lose their list indentation
- where: apps/guide-stoat/src/steps/18-picking/Stoat.css:85
- scenario: Add boxes and repeatedly group the existing group with another box until Work has four ancestors. Its list row has data-depth="4" and falls back to the root padding instead of appearing one step deeper than its parent.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/SelectionList.tsx
- size: line
- cause: fixed set of depth selectors
- confidence: sure

## The picking example selects boxes through their transparent rounded corners
- where: apps/guide-stoat/src/steps/18-picking/drawBox.ts:56 (BOX_PAINTER)
- scenario: With the Select tool, click just inside the pose rectangle at a rounded-off corner of Start. The custom painter supplies no silhouette, so shape picking accepts the rectangular prefilter and selects Start even though the corner has no box ink.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rounded paint path omitted from picking geometry
- confidence: sure

## Move group and Turn group stay enabled when the group is locked
- where: apps/guide-stoat/src/steps/18-picking/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order and invoke either command under Arrange. The existence-only predicate enables both commands, then setPose throws on the locked group. Both commands should refuse with a lock reason.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enablement checks existence alone
- confidence: sure

## Locking one box breaks the whole Recolor command
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:48 (recolor)
- scenario: Lock Work in Paint order, then choose Recolor. The enabled command sends setData for Work in the same atomic batch as the other boxes, so the lock guard refuses the batch and the unlocked boxes do not change. Recolor should operate on eligible boxes or explain why it is unavailable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/commands.ts
- size: function
- cause: rotation includes locked nodes
- confidence: sure

## Add box offers an edit into a locked layer
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:140 (StoatEditor)
- scenario: With room still in the row, lock the boxes layer in Paint order and press B or the Add box button. Its capacity check admits the action and scene.add throws when it writes to the locked layer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enablement ignores destination lock
- confidence: sure

## Start's color slider remains editable after Start is locked or deleted
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:198 (StoatEditor)
- scenario: Lock Start from Paint order and move its color slider. The slider attempts to update the locked node and the scene guard throws. Deleting Start leaves the same interactive slider visible with a substitute blue value and a callback that silently does nothing. The control should be unavailable when its target cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: function
- cause: slider enablement ignores target state
- confidence: sure

## The color slider reports blue for Start while Start has a gradient
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:197 (StoatEditor)
- scenario: Invoke Recolor on the initial scene. Start receives Done's gradient and colorIndexOf returns -1. The slider then represents Start as the first blue swatch, including its accessible value text, even though Start has a gradient.
- evidence: read
- severity: low
- fix:
- size: function
- cause: off-palette paint mapped to a real swatch
- confidence: sure

## Open can replace the document before reporting that opening failed
- where: apps/guide-stoat/src/steps/18-picking/file.ts:24 (openFromFile)
- scenario: Open a saved scene document whose scene state is valid but whose paired history contains an op that this scene cannot rebuild. loadState replaces the document and clears its history. Strict restorePairedHistory then throws and the status says “Could not open” even though the old document and history have already been replaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document replacement precedes fallible history restore
- confidence: sure

## Releasing over the connection's source can connect to a box underneath
- where: apps/guide-stoat/src/steps/18-picking/connect.ts:52 (connectAction)
- scenario: Move Start to overlap Work in an area where Start is topmost, then drag Start's handle back onto the overlap. The pick excludes Start before choosing a target, so it returns Work and creates a link even though the guide promises that releasing on the source writes nothing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: source removed before resolving the visible target
- confidence: sure

## A modified press is claimed by the handle without a matching binding
- where: apps/guide-stoat/src/steps/18-picking/connect.ts:92 (connectContribution)
- scenario: Hold Shift while pressing and dragging a selected box's connection handle. The handle claims pointer presses regardless of modifiers, but both claimed bindings omit mods and therefore only match unmodified input. The press reaches neither Connect nor the underlying tool, despite the handle displaying its connection cursor.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/handle.ts
- size: function
- cause: claim admits more inputs than its bindings
- confidence: sure

## One Alt-click in Paint order creates several separate undo steps
- where: apps/guide-stoat/src/steps/18-picking/TreePanel.tsx:42 (TreePanel)
- scenario: Alt-click Work's visibility checkbox when the opening rows are visible. LayerList supplies multiple changes for the single solo operation, but each is recorded separately. One Undo restores only the last changed flag, leaving part of the solo operation in effect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one UI operation written as separate history entries
- confidence: sure

## Files read

apps/guide-stoat/src/steps/18-picking/ActionButton.tsx
apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx
apps/guide-stoat/src/steps/18-picking/DispatchLog.tsx
apps/guide-stoat/src/steps/18-picking/HistoryPanel.tsx
apps/guide-stoat/src/steps/18-picking/PageCaption.tsx
apps/guide-stoat/src/steps/18-picking/SelectionList.tsx
apps/guide-stoat/src/steps/18-picking/Stoat.css
apps/guide-stoat/src/steps/18-picking/Stoat.tsx
apps/guide-stoat/src/steps/18-picking/TreePanel.tsx
apps/guide-stoat/src/steps/18-picking/arrange.ts
apps/guide-stoat/src/steps/18-picking/commands.ts
apps/guide-stoat/src/steps/18-picking/connect.ts
apps/guide-stoat/src/steps/18-picking/drawBox.ts
apps/guide-stoat/src/steps/18-picking/edits.ts
apps/guide-stoat/src/steps/18-picking/file.ts
apps/guide-stoat/src/steps/18-picking/handle.ts
apps/guide-stoat/src/steps/18-picking/menus.ts
apps/guide-stoat/src/steps/18-picking/paint.ts
apps/guide-stoat/src/steps/18-picking/preset.ts
apps/guide-stoat/src/steps/18-picking/tools.ts

<!-- done: 13 findings, files read: 20 -->

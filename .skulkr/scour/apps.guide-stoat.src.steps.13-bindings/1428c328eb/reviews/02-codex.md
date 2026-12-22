## The Start color slider reports blue after Start receives a gradient
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:187 (StoatEditor)
- scenario: Run Edit → Recolor on the opening scene → Start receives Done's gradient, but the slider shows and announces blue because the unknown color index is clamped to zero. The control should expose the unmatched fill instead of claiming Start has the first palette color.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
- size: function
- cause: unmatched fill collapsed to first palette entry
- confidence: sure

## The Start color slider stays enabled after Start is deleted
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:184 (StoatEditor)
- scenario: Select Start and delete it, then drag Start's color → the slider still accepts input but setBoxColor returns without changing the scene. The control should be unavailable while its target is absent and recover when undo restores Start.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
- size: line
- cause: slider availability ignores target existence
- confidence: sure

## Short windows collapse the dispatch log to zero height
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.css:99 (.stoat-dispatches)
- scenario: Open Chapter 13 in a 400-pixel-high browser window and select a box → the fixed 320-pixel canvas and the toolbars consume the available height, and the dispatch list can shrink to zero. Scrolling the host can reveal the overflowing canvas but cannot reveal records inside the zero-height list. The chapter needs a usable log even when the whole layout must scroll.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.css
- size: line
- cause: scroll pane has no minimum usable height
- confidence: sure

## Move group and Turn group remain enabled after locking the group
- where: apps/guide-stoat/src/steps/13-bindings/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order, then choose Arrange → Move group or Turn group → the action is enabled because the node exists, but scene.setPose refuses the locked node by throwing. The actions should be disabled for an effectively locked group.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/commands.ts
- size: line
- cause: action gate checks existence only
- confidence: sure

## Deleting an earlier added box makes Add box reuse an occupied slot
- where: apps/guide-stoat/src/steps/13-bindings/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again → one added box remains, so the new box gets the same coordinates and label as Box 2, covering it and leaving the first slot empty. The new box should occupy the free first slot.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/edits.ts
- size: function
- cause: survivor count used as slot index
- confidence: sure

## Start's color control invokes a forbidden edit when Start is locked
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:188 (StoatEditor)
- scenario: Lock Start in Paint order and drag its color slider → the input calls setBoxColor, whose scene.update throws for the locked node. The slider should disable the edit while Start is effectively locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
- size: line
- cause: slider ignores effective lock
- confidence: sure

## Recolor changes the fill of locked boxes
- where: apps/guide-stoat/src/steps/13-bindings/edits.ts:47 (recolor)
- scenario: Lock Start in Paint order and run Edit → Recolor → Start still receives Done's gradient because Recolor includes all boxes and applies raw setData ops, whose implementation assigns data directly. Locked boxes should keep their fill.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/edits.ts
- size: function
- cause: raw write batch includes locked nodes
- confidence: sure

## A history restore failure is reported as an open failure after replacing the document
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:24 (openFromFile)
- scenario: Open a scene document with valid scene content and paired history in the current form containing an operation this build cannot restore → loadState has already replaced the working scene and cleared its undo stack when strict history restore throws. The status says “Could not open” even though the new scene is live. The scene replacement and its reported outcome should agree.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/file.ts
- size: function
- cause: one failure handler covers two separately committed operations
- confidence: sure

## Add box remains enabled when the boxes layer is locked
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:132 (StoatEditor)
- scenario: Lock the boxes layer while the added-box row has space, then click Add box → the slot-count gate still enables the action and addBox attempts to insert onto the locked layer. The action should refuse before attempting the insertion.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
- size: line
- cause: insertion gate ignores layer lock
- confidence: sure

## Files read

apps/guide-stoat/src/steps/13-bindings/ActionButton.tsx
apps/guide-stoat/src/steps/13-bindings/DispatchLog.tsx
apps/guide-stoat/src/steps/13-bindings/HistoryPanel.tsx
apps/guide-stoat/src/steps/13-bindings/PageCaption.tsx
apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx
apps/guide-stoat/src/steps/13-bindings/Stoat.css
apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
apps/guide-stoat/src/steps/13-bindings/TreePanel.tsx
apps/guide-stoat/src/steps/13-bindings/bindings.ts
apps/guide-stoat/src/steps/13-bindings/commands.ts
apps/guide-stoat/src/steps/13-bindings/drawBox.ts
apps/guide-stoat/src/steps/13-bindings/edits.ts
apps/guide-stoat/src/steps/13-bindings/file.ts
apps/guide-stoat/src/steps/13-bindings/menus.ts
apps/guide-stoat/src/steps/13-bindings/paint.ts

<!-- done: 9 findings, files read: 15 -->

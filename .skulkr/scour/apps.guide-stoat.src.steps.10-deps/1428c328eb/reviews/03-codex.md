## The color slider reports blue for a gradient or a custom fill
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:168 (StoatEditor)
- scenario: Choose Recolor on the opening scene. Start receives Done's gradient, but the slider displays position zero and announces the blue hex value. Dragging the thumb to its current position also cannot express a change to that blue. The control needs a distinct representation for a fill outside its palette.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/edits.ts
- size: design
- cause: out-of-palette state collapsed to the first palette value
- confidence: sure

## Selection rows at depth four lose all indentation
- where: apps/guide-stoat/src/steps/10-deps/Stoat.css:77 (selection row depth rules)
- scenario: Repeatedly group a group with another box, adding boxes as needed. A box with four ancestors has data-depth="4" and receives the same indentation as a root even though its parent at depth three is indented.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/10-deps/SelectionList.tsx
- size: function
- cause: fixed set of depth selectors
- confidence: sure

## Deleting an earlier added box makes the next box overlap a surviving one
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The new node is another Box 2 at the exact location of the surviving Box 2. The first slot is free and should be used.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx
- size: function
- cause: live box count used as a free slot index
- confidence: sure


## Locking the opening group leaves commands that throw when invoked
- where: apps/guide-stoat/src/steps/10-deps/commands.ts:32 (commandsOf)
- scenario: Lock the group row in Paint order, then choose Move group or Turn group from Arrange. The enabled check sees the group still exists, but scene.setPose throws through the lock guard. Both commands should refuse while the target is effectively locked.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: enablement checks existence only
- confidence: sure

## The color slider can throw while Start is locked
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:169 (StoatEditor)
- scenario: Lock Start or its boxes layer in Paint order and move Start's color slider. Its input calls setBoxColor, which reaches scene.update and throws for the locked node. Deleting Start also leaves this control actionable even though moving it cannot change anything.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/edits.ts
- size: function
- cause: the control does not check whether its target can be edited
- confidence: sure

## Recolor silently fails for every box when any box is locked
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:47 (recolor)
- scenario: Lock Work in Paint order and choose Recolor in Edit. The action offers no refusal, builds an op for Work alongside the unlocked boxes, and ignores the failed batch. The action should explain why it cannot rotate the fills or rotate over an explicitly defined editable subset.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/commands.ts
- size: function
- cause: rotation includes locked targets and ignores commit failure
- confidence: sure

## Duplicating existing boxes can make an empty add row appear full
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:24 (addedBoxesOf)
- scenario: Select Start and use Duplicate four times without using Add box. Each clone has box data and a fresh ID, so Add box refuses with “The row is full” although none of its row slots has been used.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx
- size: design
- cause: every non-opening box is treated as a row allocation
- confidence: sure

## The history baseline is presented as the beginning even after old edits expire
- where: apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx:18 (HistoryPanel)
- scenario: Make 21 separate edits and click Start of history. The 20-entry limit has already dropped the first edit, so the jump still leaves that edit applied. The row should describe the earliest retained state.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: bounded history cursor zero is labeled as the start
- confidence: sure

## Files read

apps/guide-stoat/src/steps/10-deps/ActionButton.tsx
apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx
apps/guide-stoat/src/steps/10-deps/PageCaption.tsx
apps/guide-stoat/src/steps/10-deps/SelectionList.tsx
apps/guide-stoat/src/steps/10-deps/Stoat.css
apps/guide-stoat/src/steps/10-deps/Stoat.tsx
apps/guide-stoat/src/steps/10-deps/TreePanel.tsx
apps/guide-stoat/src/steps/10-deps/commands.ts
apps/guide-stoat/src/steps/10-deps/drawBox.ts
apps/guide-stoat/src/steps/10-deps/edits.ts
apps/guide-stoat/src/steps/10-deps/menus.ts
apps/guide-stoat/src/steps/10-deps/paint.ts

<!-- done: 8 findings, files read: 12 -->

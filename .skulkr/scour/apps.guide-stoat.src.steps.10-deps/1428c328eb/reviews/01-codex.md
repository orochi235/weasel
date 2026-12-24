## Adding a box after deleting an earlier one overlaps the surviving box
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add another. The new box is also labeled Box 2 and goes at x=180 directly over the survivor. The free slot is at x=40.
- evidence: read
- severity: medium
- size: function
- cause: live count used as slot index
- confidence: sure

## Duplicates consume the Add box row's capacity
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start four times without using Add box. Edit and the toolbar report that the row is full even though Add box has never occupied a slot. Every duplicate retains the box role and gets a non-opening id.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx
- size: design
- cause: box provenance inferred from exclusion of opening ids
- confidence: sure

## The Start color slider reports blue for a gradient or a custom paint
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:168 (StoatEditor)
- scenario: Choose Edit → Recolor on the opening scene. Start receives Done's gradient and colorIndexOf returns -1, but the slider displays and announces the blue swatch. Paint with a custom color outside the palette gives the same false reading.
- evidence: read
- severity: low
- size: function
- cause: unknown fill coerced to the first palette item
- confidence: sure

## The Start color slider stays enabled after Start is deleted
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:165 (StoatEditor)
- scenario: Select Start and delete it, then use the slider. The control still offers a color edit, but setBoxColor returns immediately because its fixed target is gone. The control should be unavailable until undo restores Start.
- evidence: read
- severity: low
- size: line
- cause: slider availability ignores target existence
- confidence: sure

## Add box throws when the boxes layer is locked
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:114 (StoatEditor)
- scenario: Lock the boxes layer in Paint order with room left in the row. Add box remains enabled. Activating it calls scene.add, whose addPayload refuses additions to a locked layer by throwing.
- evidence: read
- severity: medium
- size: line
- cause: capacity check omits layer lock
- confidence: sure

## Move group and Turn group throw on a locked group
- where: apps/guide-stoat/src/steps/10-deps/commands.ts:32 (commandsOf)
- scenario: Lock the opening group or its boxes layer in Paint order, then choose Move group or Turn group. Both remain enabled, but scene.setPose throws on the locked target.
- evidence: read
- severity: medium
- size: line
- cause: availability checks existence alone
- confidence: sure

## Recolor tries to write locked boxes
- where: apps/guide-stoat/src/steps/10-deps/edits.ts:47 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. The fill cycle still emits a setData op for Work. The default commit adapter calls scene.update, which refuses the locked write by throwing. The command should respect the lock before submitting the batch.
- evidence: read
- severity: medium
- size: function
- cause: fill cycle includes locked targets
- confidence: sure

## The Start color slider throws on a locked target
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:169 (StoatEditor)
- scenario: Lock Start in Paint order and move its color slider. The control still sends onInput to setBoxColor, whose scene.update throws on a locked node. The editor should disable the color control while the lock is effective.
- evidence: read
- severity: medium
- size: line
- cause: slider availability ignores effective lock
- confidence: sure

## Paint accepts locked boxes supplied by the documented operands override
- where: apps/guide-stoat/src/steps/10-deps/paint.ts:27 (boxesIn)
- scenario: Follow Chapter 10's createOperandList example with Start as the explicit operand, then lock Start in Paint order. The independent list still supplies Start. Paint reports enabled, but the setData op reaches scene.update and is refused. Check effective editability in both availability and execution.
- evidence: read
- severity: medium
- size: function
- cause: role-only operand filtering
- confidence: sure

## One Alt-click in Paint order creates multiple undo steps
- where: apps/guide-stoat/src/steps/10-deps/TreePanel.tsx:42 (TreePanel)
- scenario: Alt-click Start's visibility checkbox in the opening scene. LayerList supplies several flag changes for that single solo operation. Each setter records its own entry, so one Undo restores only one flag and leaves the scene partly soloed.
- evidence: read
- severity: medium
- size: function
- cause: multi-row toggle applied outside a scene batch
- confidence: sure

## Widening the sidebar pushes its controls out of the guide frame
- where: apps/guide-stoat/src/steps/10-deps/Stoat.css:57 (.stoat-side)
- scenario: In the documented 832px-wide chapter embed, widen the sidebar to 480px. The nonshrinking 560px canvas and 480px sidebar already require 1040px before the seam and padding. The right side of Paint order moves outside the visible frame and requires horizontal scrolling to reach it.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.tsx
- size: function
- cause: resize limit independent of available frame width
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

<!-- done: 11 findings, files read: 12 -->

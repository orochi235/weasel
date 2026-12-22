## Adding a box after deleting an earlier box overlaps a surviving box

- where: apps/guide-stoat/src/steps/14-drags/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The remaining count is one, so the new Box 2 appears in the existing Box 2's slot at x=180. The free first slot stays empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: box count used as slot occupancy
- confidence: sure

## Duplicating opening boxes can fill an empty Add box row

- where: apps/guide-stoat/src/steps/14-drags/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start four times while leaving the lower row empty. The four copies have new ids, so Add box reports that the row is full despite no Add box slots having been used.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/Stoat.tsx
- size: design
- cause: all non-opening box ids counted as Add box allocations
- confidence: sure

## Start's color slider reports blue for a gradient and accepts edits for a deleted box

- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:210 (StoatEditor)
- scenario: Recolor once from the opening scene to give Start Done's gradient. The slider reports the first palette color as Start's current color. Delete Start and the same slider remains operable, although its handler discards edits. The control should represent the off-palette state and be unavailable when its target is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing and off-palette fill states collapsed to the first palette index
- confidence: sure

## The color slider throws when Start is locked

- where: apps/guide-stoat/src/steps/14-drags/edits.ts:69 (setBoxColor)
- scenario: Lock Start or its layer in Paint order, then change Start's color using the slider. The slider still invokes scene.update, whose lock guard throws. A locked target should disable the control.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/Stoat.tsx
- size: function
- cause: direct slider edit ignores effective lock
- confidence: sure

## Move group and Turn group remain enabled for a locked group

- where: apps/guide-stoat/src/steps/14-drags/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order, then choose Move group or Turn group. The menu still offers both commands, but scene.setPose throws and the registry rejects the invocation. Both commands should show why the group cannot be edited.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enabled predicate checks existence alone
- confidence: sure

## Boxes' own move moves a selected member twice when its group is also selected

- where: apps/guide-stoat/src/steps/14-drags/move.ts:19 (moveBoxesAction start)
- scenario: Select the opening Group and add Work to the selection using the Boxes list. With Boxes' own move selected, drag the selection right. Work inherits the group's translation and receives the same translation in its local pose, so it moves twice as far as Done even with the group unrotated.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selected descendants retained alongside selected ancestors
- confidence: sure

## A lock applied during Boxes' own move makes release attempt a forbidden write

- where: apps/guide-stoat/src/steps/14-drags/move.ts:40 (moveBoxesAction onEnd)
- scenario: Start dragging selected Start with Boxes' own move. With the pointer still held, activate its Paint order lock with the keyboard, then release the pointer. The lock drops Start from the live selection, but onEnd still calls scene.setPose on the captured id and the lock guard throws. The release should finish without trying to write the newly locked node.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag commit uses captured operands without revalidation
- confidence: sure

## Alt-clicking an eye or lock splits one Paint order operation across undo entries

- where: apps/guide-stoat/src/steps/14-drags/TreePanel.tsx:42 (TreePanel write)
- scenario: Alt-click Work's visibility checkbox to solo it. LayerList passes one change map covering other visible rows. Each setter records its own undo entry, so one Undo only backs out the last toggle and leaves an intermediate visibility state. Undo should restore the state before the Alt-click.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multi-row change applied outside a scene batch
- confidence: sure

## Boxes list loses indentation at the fourth nesting level

- where: apps/guide-stoat/src/steps/14-drags/Stoat.css:85 (depth selectors)
- scenario: Repeatedly group a group with a duplicate box, producing four ancestors for an inner box. SelectionList emits data-depth="4", but that row is flush with the roots while its ancestors are indented. Indentation should keep reflecting ancestry.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/14-drags/SelectionList.tsx
- size: function
- cause: indentation rules stop at depth three
- confidence: sure

## Add box is offered while its destination layer is locked

- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:154 (StoatEditor)
- scenario: Lock the boxes layer with slots still free. Add box stays enabled in the toolbar and menu. Activating it reaches scene.add, which refuses insertion into the locked layer by throwing. The action should show that the layer is locked before invocation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enabled predicate checks capacity alone
- confidence: sure

## Recolor submits writes to locked boxes

- where: apps/guide-stoat/src/steps/14-drags/edits.ts:48 (recolor)
- scenario: Lock Work through Paint order and choose Recolor. The action includes Work in its rotation batch and passes its data mutation through the scene adapter, whose update rejects edits to locked nodes. The menu offers the command without surfacing the lock conflict.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/commands.ts
- size: function
- cause: recolor targets every box without checking effective locks
- confidence: sure

## Files read

apps/guide-stoat/src/steps/14-drags/ActionButton.tsx
apps/guide-stoat/src/steps/14-drags/DispatchLog.tsx
apps/guide-stoat/src/steps/14-drags/HistoryPanel.tsx
apps/guide-stoat/src/steps/14-drags/PageCaption.tsx
apps/guide-stoat/src/steps/14-drags/SelectionList.tsx
apps/guide-stoat/src/steps/14-drags/Stoat.css
apps/guide-stoat/src/steps/14-drags/Stoat.tsx
apps/guide-stoat/src/steps/14-drags/TreePanel.tsx
apps/guide-stoat/src/steps/14-drags/bindings.ts
apps/guide-stoat/src/steps/14-drags/commands.ts
apps/guide-stoat/src/steps/14-drags/drawBox.ts
apps/guide-stoat/src/steps/14-drags/edits.ts
apps/guide-stoat/src/steps/14-drags/file.ts
apps/guide-stoat/src/steps/14-drags/menus.ts
apps/guide-stoat/src/steps/14-drags/move.ts
apps/guide-stoat/src/steps/14-drags/paint.ts

<!-- done: 11 findings, files read: 16 -->

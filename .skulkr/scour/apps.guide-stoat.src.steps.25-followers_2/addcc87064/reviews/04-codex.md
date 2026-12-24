## Add box reuses a label that is still on the canvas
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:42 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add another box → the surviving Box 2 and the new box both read “Box 2” because the live box count is used as a serial. Drawing or duplicating an unrelated box also advances the sequence.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: live non-opening box count used as an Add box serial
- confidence: sure

## A link points backward when its boxes overlap without covering either center
- where: apps/guide-stoat/src/steps/25-followers/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes on the same horizontal centerline, then move the target until its center is 90 units right of the source center → the source endpoint is 60 units right of the source center and the target endpoint is 30 units right of it, so the arrow points left across the overlap. There is no exposed segment between the two edges to draw.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: endpoint tests omit the order of the clipped endpoints
- confidence: sure

## A modified click falls through the connection handle's bindings
- where: apps/guide-stoat/src/steps/25-followers/connect.ts:118 (connectContribution)
- scenario: Hold Shift or Ctrl over a selected box's connection handle and press and release without dragging → the exclusive region claims the press, but its click binding accepts only an unmodified click. The claimed click is dropped and can warn in development, which the grab action is intended to prevent.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: modifier coverage differs between the claimed press and its click binding
- confidence: sure

## Recolor fails when any box is locked
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:58 (recolor)
- scenario: Lock Work in Paint order, then choose Edit → Recolor → the action is enabled and submits a write for Work. The default commit adapter calls scene.update, which throws on the lock and aborts the batch. Recolor should restrict the cycle to editable boxes or report that it is unavailable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/commands.ts
- size: function
- cause: recolor operands ignore effective locks
- confidence: sure

## Add box stays enabled when the lane is locked
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:31 (canAddBox)
- scenario: Lock the empty Lane in Paint order and press B or click Add box → the capacity check returns true and scene.add throws on insertion under the locked parent. The action should refuse with a reason.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: add eligibility checks capacity alone
- confidence: sure

## Start's color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:78 (setBoxColor)
- scenario: Lock Start in Paint order and move the Start's color slider → scene.update throws. The slider should indicate the box is unavailable and the write should respect the lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: function
- cause: direct color edit checks role alone
- confidence: sure

## Resizing a box leaves its label at the old center
- where: apps/guide-stoat/src/steps/25-followers/drawBox.ts:77 (LABEL_PAINTER)
- scenario: Resize Start from 120 to 240 units wide with the right-edge handle → the box center moves from 60 to 120 units from its left edge, but its unselected label retains its 120-unit pose and is still painted 60 units in. The label should stay centered on the resized box in preview and after commit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/document.ts, apps/guide-stoat/src/steps/25-followers/edits.ts, apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
- size: design
- cause: label bounds are stored independently of the box's displayed bounds
- confidence: sure

## A slow earlier Open can replace a document opened later
- where: apps/guide-stoat/src/steps/25-followers/file.ts:24 (openFromFile)
- scenario: Open a large saved Stoat document, then open a small saved document while the first File.text is pending → if the smaller read completes first, the larger read can later overwrite its scene, history, and status. The latest successful Open should stay in effect.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/commands.ts
- size: function
- cause: overlapping opens have no ordering or stale-completion guard
- confidence: likely

## Files read

apps/guide-stoat/src/steps/25-followers/centers.ts
apps/guide-stoat/src/steps/25-followers/commands.ts
apps/guide-stoat/src/steps/25-followers/connect.ts
apps/guide-stoat/src/steps/25-followers/document.ts
apps/guide-stoat/src/steps/25-followers/drawBox.ts
apps/guide-stoat/src/steps/25-followers/edits.ts
apps/guide-stoat/src/steps/25-followers/file.ts
apps/guide-stoat/src/steps/25-followers/handle.ts
apps/guide-stoat/src/steps/25-followers/lane.ts
apps/guide-stoat/src/steps/25-followers/link.ts
apps/guide-stoat/src/steps/25-followers/menus.ts
apps/guide-stoat/src/steps/25-followers/pages.ts
apps/guide-stoat/src/steps/25-followers/paint.ts
apps/guide-stoat/src/steps/25-followers/prefs.ts
apps/guide-stoat/src/steps/25-followers/preset.ts
apps/guide-stoat/src/steps/25-followers/properties.ts
apps/guide-stoat/src/steps/25-followers/rulers.ts
apps/guide-stoat/src/steps/25-followers/tools.ts
<!-- done: 8 findings, files read: 18 -->

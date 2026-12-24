## Adding a box after deleting an earlier one overlaps a surviving box
- where: apps/guide-stoat/src/steps/12-gestures/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The surviving count is one, so the new box gets Box 2's name and position while the first slot stays empty.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: design
- cause: live box count used as slot identity
- confidence: sure

## The Start color slider offers an edit after Start is deleted
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:183 (StoatEditor)
- scenario: Delete Start, then use the enabled color slider. It announces the first palette color as the current value even though Start is absent, and every edit silently returns from setBoxColor. The control should reflect that its target is unavailable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target availability check
- confidence: sure

## The Start color slider reports blue for off-palette fills
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:186 (StoatEditor)
- scenario: Recolor the opening scene so Start receives Done's gradient, or Paint Start with a custom color. colorIndexOf returns -1 and the slider presents the first palette color as the current fill. It should expose that the current fill is outside the palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown color mapped to the first palette entry
- confidence: sure

## Open can replace the scene and then report that it failed
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:24 (openFromFile)
- scenario: Open a document whose scene is valid and whose paired history refers to an operation this canvas cannot restore. loadState replaces the live document before strict restorePairedHistory throws. The status says “Could not open” even though the previous scene has already been replaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene committed before fallible history restore
- confidence: sure

## Move group and Turn group remain enabled for a locked group
- where: apps/guide-stoat/src/steps/12-gestures/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order, then choose Move group or Turn group. The enabled predicate checks only existence and the command reaches scene.setPose, which throws for an effectively locked node. Both commands should be disabled with a reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: command eligibility omits the lock guard
- confidence: sure

## Add box remains enabled when the destination layer is locked
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:131 (StoatEditor)
- scenario: Lock the boxes layer with the row still empty, then invoke Add box. Its capacity check passes and scene.add refuses insertion into the locked layer. The action should show the lock as its disabled reason.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: capacity is the only eligibility check
- confidence: sure

## The Start color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:187 (StoatEditor)
- scenario: Lock Start or its layer, then move the slider. setBoxColor finds the box and calls scene.update, which throws for an effectively locked node. The slider should be disabled while that lock applies.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/edits.ts
- size: line
- cause: color control omits the lock guard
- confidence: sure

## Recolor includes locked boxes in its write batch
- where: apps/guide-stoat/src/steps/12-gestures/edits.ts:52 (recolor)
- scenario: Lock Work and choose Edit → Recolor. Its op still goes through the default adapter to scene.update, where the lock guard refuses it. The command should either disable with a reason or define a recolor over editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/commands.ts
- size: function
- cause: unfiltered recolor targets
- confidence: sure

## The gesture log drops multitouch movement updates
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:44 (watchGestures)
- scenario: Put two fingers on the canvas and move them repeatedly before lifting. The recognizer dispatches at contact and release, but its move path requires multiTouchInFlight to return true. The logger hardcodes false, so the log's count does not advance as the fingers move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active multitouch always reported as false
- confidence: sure

## The layout forces the sidebar outside a narrow frame
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.css:53 (.stoat-body)
- scenario: Open the chapter in a frame narrower than the 560px canvas and the default 260px sidebar combined. The fixed-width stage and nonshrinking sidebar stay side by side without a local horizontal scroll container or a stacked layout. The sidebar and resize seam extend beyond the frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed minimum content widths in a single flex row
- confidence: sure

## Files read

apps/guide-stoat/src/steps/12-gestures/ActionButton.tsx
apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx
apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx
apps/guide-stoat/src/steps/12-gestures/PageCaption.tsx
apps/guide-stoat/src/steps/12-gestures/SelectionList.tsx
apps/guide-stoat/src/steps/12-gestures/Stoat.css
apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
apps/guide-stoat/src/steps/12-gestures/TreePanel.tsx
apps/guide-stoat/src/steps/12-gestures/commands.ts
apps/guide-stoat/src/steps/12-gestures/drawBox.ts
apps/guide-stoat/src/steps/12-gestures/edits.ts
apps/guide-stoat/src/steps/12-gestures/file.ts
apps/guide-stoat/src/steps/12-gestures/menus.ts
apps/guide-stoat/src/steps/12-gestures/paint.ts
apps/guide-stoat/src/steps/12-gestures/watchGestures.ts

<!-- done: 10 findings, files read: 15 -->

## Deleting an added box makes the next box overlap a survivor
- where: apps/guide-stoat/src/steps/12-gestures/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again → the new box uses Box 2's position and label because one box remains, while the first slot stays empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: occupied count used as free slot index
- confidence: sure

## Duplicating an opening box consumes an Add box slot
- where: apps/guide-stoat/src/steps/12-gestures/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start, then use Add box for the first time → the first actual addition lands in slot two and is called Box 2. Four duplicates exhaust Add box before it has filled any slots.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: design
- cause: every non-opening box counted as an Add box result
- confidence: sure

## Releasing a mouse press outside the canvas leaves the gesture log tracking it
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:50 (watchGestures)
- scenario: Press near a canvas edge, move onto the sidebar and release there with a mouse press that has no canvas capture → the watcher drops the move and release, so its recognizer retains the press and can fire a phantom hold or report a drag on reentry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target containment required for tracked pointer endings
- confidence: likely

## The Start color slider reports blue for an off-palette fill
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:186 (StoatEditor)
- scenario: Recolor the initial scene once → Start takes Done's gradient, but its slider displays and announces the first blue swatch. Deleting Start also leaves an enabled slider reporting blue whose writes do nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unknown and missing colors mapped to a valid swatch
- confidence: sure

## Move group and Turn group offer edits that the scene refuses
- where: apps/guide-stoat/src/steps/12-gestures/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order and invoke Move group or Turn group → the menu offers the command because the group still exists, then setPose hits the scene's lock guard. The command should be disabled while the group is locked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: existence checked without effective lock
- confidence: sure

## Opening another Weasel document can load data the Stoat panels cannot read
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:23 (openFromFile)
- scenario: Pick a scene document exported through encodeSceneDocument by a Weasel caller that uses null node data on the boxes layer → the envelope decoder accepts its generic scene shape and loadState installs it, then SelectionList reads node.data.role during render. Open should reject incompatible app data before replacing the current scene.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: decoder type arguments substitute for runtime app data validation
- confidence: sure

## A rejected history can leave a document installed after Open reports failure
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:24 (openFromFile)
- scenario: Open a compatible saved scene paired with history containing a custom op from a Weasel host that Stoat has no factory for → loadState replaces the current document, strict history restore throws, and Open reports that it could not open the file. The original scene should survive a failed Open, or the status should describe the successful scene load and failed history restore.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene replacement precedes fallible history restoration
- confidence: sure

## Widening the sidebar pushes its controls beyond the chapter frame
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.css:49 (stoat-body)
- scenario: Drag the resize seam to the 480px maximum in the chapter's 832px frame → the canvas requires 560px and the nonshrinking sidebar requires another 480px before padding and the seam, placing the sidebar's trailing controls beyond the frame and requiring horizontal scrolling to reach them.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: function
- cause: sidebar bounds independent of space available beside the canvas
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

<!-- done: 8 findings, files read: 15 -->

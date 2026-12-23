## Resizing a box leaves its label centered on the original rectangle
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:100 (label)
- scenario: Widen Start or shrink it to the permitted 60 by 40 with the default kit resize handles → the label still centers on its own 120 by 80 rectangle, so it is off-center and can sit at the new box edge. The label should follow the resized box's dimensions.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/edits.ts, apps/guide-stoat/src/steps/15-keys/drawBox.ts
- size: design
- cause: fixed-size label poses
- confidence: likely

## A narrow canvas makes part of the fitted page unreachable without scrolling
- where: apps/guide-stoat/src/steps/15-keys/Stoat.css:28 (.stoat-stage)
- scenario: Use a narrow window or widen the sidebar until the main column is narrower than 560 CSS pixels, then click Fit page → the view fits the fixed 560px canvas and the stage displays only a horizontal slice. The whole page should fit the visible workspace.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx, apps/guide-stoat/src/steps/15-keys/commands.ts
- size: design
- cause: fit uses backing layout width instead of visible width
- confidence: sure

## Recolor submits writes to locked boxes
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:48 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor → the command still includes a setData for Work, and the commit adapter's scene.update refuses that write. The enabled command should either recolor eligible boxes or refuse before attempting the batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/commands.ts
- size: function
- cause: paint-order enumeration has no lock check
- confidence: sure

## Custom Move can commit against a parent transform that changed during the drag
- where: apps/guide-stoat/src/steps/15-keys/move.ts:24 (moveBoxesAction)
- scenario: Use Boxes' own move and drag Work while a second input activates Turn group in the Arrange menu → the move still converts the release delta using the group's transform from press time, so Work travels in the wrong world direction in the now-rotated group. The action should cancel on a changed frame or resolve the delta in the current frame.
- evidence: read
- severity: medium
- size: function
- cause: captured parent transform with no commit-time check
- confidence: likely

## Custom Move attempts to write locked selections
- where: apps/guide-stoat/src/steps/15-keys/move.ts:21 (moveBoxesAction)
- scenario: Lock Work in Paint order, select it through the Boxes list alongside an unlocked box, and drag the unlocked selected body with Boxes' own move → the action previews every operand and attempts setPose on the locked operand at release. It should reject the ineligible drag before showing that preview or move only eligible operands.
- evidence: read
- severity: medium
- size: function
- cause: operand collection lacks lock validation
- confidence: likely

## An opened document can retain the previous document's last-step message
- where: apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx:16 (HistoryPanel)
- scenario: Undo Recolor, then open a saved document without history → the list reflects the loaded document but the last-step output can still say “undo: Recolor” from the previous document. Reset the output on document replacement.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/file.ts, apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: function
- cause: message state keyed to scene object reused by Open
- confidence: likely

## Dispatch log hides inputs that find no binding
- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:77 (DispatchLog)
- scenario: With the canvas owning keys, press an unbound key and inspect the log to see why it did nothing → the log filters out dispatch records with zero matches, so the previous matched input remains at the top. The log should show the empty result if it promises every resolved input.
- evidence: read
- severity: low
- size: line
- cause: zero-match dispatch filter
- confidence: likely

## Files read

apps/guide-stoat/src/steps/15-keys/ActionButton.tsx
apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx
apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx
apps/guide-stoat/src/steps/15-keys/PageCaption.tsx
apps/guide-stoat/src/steps/15-keys/SelectionList.tsx
apps/guide-stoat/src/steps/15-keys/Stoat.css
apps/guide-stoat/src/steps/15-keys/Stoat.tsx
apps/guide-stoat/src/steps/15-keys/TreePanel.tsx
apps/guide-stoat/src/steps/15-keys/arrange.ts
apps/guide-stoat/src/steps/15-keys/bindings.ts
apps/guide-stoat/src/steps/15-keys/commands.ts
apps/guide-stoat/src/steps/15-keys/drawBox.ts
apps/guide-stoat/src/steps/15-keys/edits.ts
apps/guide-stoat/src/steps/15-keys/file.ts
apps/guide-stoat/src/steps/15-keys/menus.ts
apps/guide-stoat/src/steps/15-keys/move.ts
apps/guide-stoat/src/steps/15-keys/paint.ts

<!-- done: 7 findings, files read: 17 -->

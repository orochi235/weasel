## Open accepts engine documents with incompatible box data
- where: apps/guide-stoat/src/steps/18-picking/file.ts:29 (openFromFile)
- scenario: Edit a saved Stoat file so Start still has role "box" but has no fill, then open it. The generic decoder checks the scene envelope and structure, so the live scene is replaced. The subsequent render reads data.fill.paint in colorIndexOf and throws. Open should reject incompatible Stoat data before replacing the current document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked app-specific document payload
- confidence: sure

## The Start color slider reports blue when Start has a different fill
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:197 (StoatEditor)
- scenario: Run Recolor on the opening scene. Start gets Done's gradient, while the slider moves to the first stop and reports its blue hex value. The control should represent the current fill as outside its palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown palette index clamped to a real color
- confidence: sure

## The Start color slider remains enabled after Start is deleted
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:195 (StoatEditor)
- scenario: Delete Start, then drag its color slider or use its arrow keys. The enabled control accepts input but setBoxColor has no box to update, so the change disappears. The control should be unavailable while its target is missing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target treated as an ordinary slider state
- confidence: sure

## Add box attempts an insertion when its destination layer is locked
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:140 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while there is room in the row, then press B or click Add box. The command remains enabled and calls scene.add, whose layer lock check throws. The command should report the locked destination before trying to add.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: function
- cause: action availability checks capacity alone
- confidence: sure

## Recolor attempts to overwrite locked boxes
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:49 (recolor)
- scenario: Lock Work in Paint order and run Recolor on the opening scene. Recolor submits a setData for every box including Work. The commit adapter calls scene.update, which refuses the locked write, so the rotation cannot complete. The command should account for locked boxes before submitting the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/commands.ts
- size: function
- cause: unfiltered paint-order traversal used as edit targets
- confidence: sure

## Moving the Start color slider attempts to update a locked box
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:70 (setBoxColor)
- scenario: Lock Start or the boxes layer in Paint order, then move the Start color slider. The input calls scene.update, which throws on the effective lock. The slider should expose the lock and avoid submitting the update, including if the lock changes during an edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: function
- cause: color edit checks the role but omits the effective lock
- confidence: sure

## Canceling a color drag can replace Start's original gradient with blue
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:198 (StoatEditor)
- scenario: Run Recolor so Start has Done's gradient, drag Start's color slider away from its initial position, then press Escape. Slider's default rollback sends its initial thumb through onInput. That index is zero, so the handler writes solid blue and loses the gradient. Cancellation should restore the exact original fill.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: function
- cause: rollback uses a lossy palette index as the original fill
- confidence: sure

## The history readout can describe the document that was just replaced
- where: apps/guide-stoat/src/steps/18-picking/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Save the opening scene, add a box, undo it, then open the saved file. Open loads into the same scene object and replaces its history. The readout keeps the previous "undo: Add box" step even though the loaded history never contained that entry. It should reset when the document is replaced.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: function
- cause: last step state follows scene identity across in-place loads
- confidence: likely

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
<!-- done: 8 findings, files read: 20 -->

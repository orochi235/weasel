## Canceling a color drag erases an existing redo branch
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:42 (BoxColorSlider)
- scenario: Add a box, undo it, then drag Start's color to another swatch and cancel. The first live write pushes a new history entry and clears the redoable Add box. Cancel undoes the color entry and drops its redo but cannot recover Add box. A canceled edit should preserve the history available before the drag.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: live previews commit to the undo stack
- confidence: sure

The same provisional push also evicts the oldest undo entry when the 20-entry limit is already full. Cancel leaves 19 applied entries and cannot recover the evicted entry.

## Cancel keeps a preview color when another edit lands during the drag
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:48 (BoxColorSlider)
- scenario: Move Start's color thumb to a different swatch, then lock Start in Paint order with a second input while the drag is open. Lock adds a history entry and disables the slider. The rollback input is refused and the newest-entry check skips the undo. Start keeps the provisional color after cancellation. The lock and the pre-drag color should both survive.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: rollback requires the drag entry to be at the head of global history
- confidence: likely

## The first palette color cannot be directly applied to an off-palette fill
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:14 (boxColorOf)
- scenario: Recolor the opening scene so Start receives Done's gradient. The control reports the gradient at numeric value zero. Press Home to apply the first solid swatch. Slider sees an unchanged value and sends no commit, leaving the gradient in place. Applying the first swatch requires first applying a different color.
- evidence: read
- severity: low
- size: function
- cause: unsupported fill shares a control value with the first swatch
- confidence: sure

## Panels collapse when wrapped toolbars consume the available height
- where: apps/guide-stoat/src/steps/09-actions/Stoat.css:51 (.stoat-body)
- scenario: Open Actions in a short browser viewport and narrow it enough for the toolbar groups to wrap until the toolbar and menu consume the available height. The body flex item can shrink to zero because its minimum height is zero. Its canvas still has its fixed height but the stretched sidebar has a zero-height scrollport, so scrolling the enclosing step can expose the canvas without exposing any panel rows.
- evidence: read
- severity: medium
- size: line
- cause: the scrolling sidebar has no usable minimum height
- confidence: sure

## Files read

apps/guide-stoat/src/steps/09-actions/ActionButton.tsx
apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx
apps/guide-stoat/src/steps/09-actions/HistoryPanel.tsx
apps/guide-stoat/src/steps/09-actions/PageCaption.tsx
apps/guide-stoat/src/steps/09-actions/SelectionList.tsx
apps/guide-stoat/src/steps/09-actions/Stoat.css
apps/guide-stoat/src/steps/09-actions/Stoat.tsx
apps/guide-stoat/src/steps/09-actions/TreePanel.tsx
apps/guide-stoat/src/steps/09-actions/commands.ts
apps/guide-stoat/src/steps/09-actions/drawBox.ts
apps/guide-stoat/src/steps/09-actions/edits.ts
apps/guide-stoat/src/steps/09-actions/menus.ts

<!-- done: 4 findings, files read: 12 -->

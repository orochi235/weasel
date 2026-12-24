## Imported node IDs can send tree toggles to a layer
- where: apps/guide-stoat/src/steps/16-tools/TreePanel.tsx:46 (TreePanel)
- scenario: Open a saved scene with a box whose ID is `layer:boxes`, then click its visibility or lock control. The node and layer have the same row ID and the handler routes the edit to the boxes layer, affecting other boxes as well. The control should change the node's flag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: node IDs share the layer row namespace
- confidence: likely

## Canceling a color drag can erase earlier history
- where: apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx:39 (BoxColorSlider)
- scenario: Add a box, undo it, drag Start's color slider to another swatch, then cancel. The first live Color entry retires the existing redo stack and cancellation undoes and drops only the Color entry. The Add box edit should still be redoable. At the 20-entry history limit, the same provisional push can also evict the oldest undo entry before the drag is canceled.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: design
- cause: provisional edits consume committed history capacity
- confidence: sure

## Add box stays enabled on a locked boxes layer and throws
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:160 (StoatEditor)
- scenario: Lock the boxes layer in Paint order with an empty row slot, then click Add box or press B. The enabled check counts slots only, and the first scene.add is refused by the layer lock guard with an exception. The action should refuse with the lock reason before running.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: function
- cause: action eligibility omits the destination layer lock
- confidence: sure

## A locked box prevents Recolor from rotating any fills
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:49 (recolor)
- scenario: Lock Start in Paint order, then choose Edit → Recolor. Recolor emits a setData op for Start and the other boxes, and the adapter's scene.update refuses the locked write. The enabled command should either rotate the editable boxes or refuse explicitly before attempting the batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/commands.ts
- size: function
- cause: recolor includes locked nodes among its write targets
- confidence: sure

## A box's label stays at its old position when the box is resized
- where: apps/guide-stoat/src/steps/16-tools/drawBox.ts:67 (LABEL_PAINTER.paint)
- scenario: Select Start using the kit's move and resize and pull the right handle to widen it. The label is a child with an independent pose, and the resize preserves the world pose of children it does not write. The painter centers the text in the old child rectangle, so Start no longer sits at the center of its box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx, apps/guide-stoat/src/steps/16-tools/edits.ts, apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx
- size: design
- cause: label bounds are independent of their box's live bounds
- confidence: sure

## The sidebar can shrink below the width of the Overview
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:72 (SIDE)
- scenario: Drag the resize handle to the 200px minimum. The overview canvas still occupies 240px before panel padding, so part of the overview requires horizontal scrolling even at a valid sidebar width. The whole overview should fit at the allowed minimum.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.css
- size: line
- cause: minimum sidebar width is smaller than fixed panel content
- confidence: sure

## Files read

apps/guide-stoat/src/steps/16-tools/ActionButton.tsx
apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx
apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx
apps/guide-stoat/src/steps/16-tools/DispatchLog.tsx
apps/guide-stoat/src/steps/16-tools/HistoryPanel.tsx
apps/guide-stoat/src/steps/16-tools/PageCaption.tsx
apps/guide-stoat/src/steps/16-tools/SelectionList.tsx
apps/guide-stoat/src/steps/16-tools/Stoat.css
apps/guide-stoat/src/steps/16-tools/Stoat.tsx
apps/guide-stoat/src/steps/16-tools/TreePanel.tsx
apps/guide-stoat/src/steps/16-tools/arrange.ts
apps/guide-stoat/src/steps/16-tools/bindings.ts
apps/guide-stoat/src/steps/16-tools/commands.ts
apps/guide-stoat/src/steps/16-tools/drawBox.ts
apps/guide-stoat/src/steps/16-tools/edits.ts
apps/guide-stoat/src/steps/16-tools/file.ts
apps/guide-stoat/src/steps/16-tools/menus.ts
apps/guide-stoat/src/steps/16-tools/move.ts
apps/guide-stoat/src/steps/16-tools/paint.ts
apps/guide-stoat/src/steps/16-tools/tools.ts

<!-- done: 6 findings, files read: 20 -->

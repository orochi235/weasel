## Canceling a color drag changes the undo and redo history
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:44 (StartColor)
- scenario: Add a box, undo Add box, start dragging Start's color, then cancel the drag. The first preview pushes Color into the main history and retires Add box from redo. Cancel undoes Color, leaving the canceled color available to redo and Add box unavailable through Redo. At the 20-entry cap, the preview also evicts the oldest undo entry. Cancel should restore both the fill and the history that existed before the drag.
- evidence: read
- severity: medium
- size: function
- cause: live preview is recorded in the main history and cancellation only undoes it
- confidence: sure

## The color slider cannot directly select blue from an outside-palette fill
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:31 (StartColor)
- scenario: Recolor the opening boxes once to give Start the gradient, then try to choose the first palette color by clicking the slider at its minimum. The slider already reports value zero and suppresses edits to that same value, so the gradient stays. Choosing another color first makes blue reachable but requires an extra edit.
- evidence: read
- severity: low
- size: function
- cause: outside-palette state shares the first color's slider value
- confidence: sure

## Activating a locked or hidden box in the list clears an unrelated selection
- where: apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx:40 (SelectionList)
- scenario: Lock Work in Paint order, select Start, then click Work's row in Boxes. The row still accepts activation. The ordinary click replaces the selection with Work, which the scene's reachability guard then removes, leaving Start deselected. An unavailable row should decline selection without disturbing the current selection, and the same applies when the box inherits a lock or is hidden.
- evidence: read
- severity: low
- size: function
- cause: the list dispatches selection clicks for unreachable nodes
- confidence: sure

## Files read

apps/guide-stoat/src/steps/13-bindings/ActionButton.tsx
apps/guide-stoat/src/steps/13-bindings/DispatchLog.tsx
apps/guide-stoat/src/steps/13-bindings/HistoryPanel.tsx
apps/guide-stoat/src/steps/13-bindings/PageCaption.tsx
apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx
apps/guide-stoat/src/steps/13-bindings/StartColor.tsx
apps/guide-stoat/src/steps/13-bindings/Stoat.css
apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
apps/guide-stoat/src/steps/13-bindings/TreePanel.tsx
apps/guide-stoat/src/steps/13-bindings/bindings.ts
apps/guide-stoat/src/steps/13-bindings/commands.ts
apps/guide-stoat/src/steps/13-bindings/drawBox.ts
apps/guide-stoat/src/steps/13-bindings/edits.ts
apps/guide-stoat/src/steps/13-bindings/file.ts
apps/guide-stoat/src/steps/13-bindings/menus.ts
apps/guide-stoat/src/steps/13-bindings/paint.ts

<!-- done: 3 findings, files read: 16 -->

## Add box stays enabled when its destination layer is locked
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:160 (addBoxAction)
- scenario: Lock the Boxes layer in Paint order with an empty row slot, then press B or click Add box. The action reports that it can run, but scene.add refuses the locked layer by throwing. The action should be disabled with a lock reason.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enablement checks capacity alone
- confidence: sure

## A canceled color drag discards redo history that predated the drag
- where: apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx:41 (BoxColorSlider)
- scenario: Add a box, undo it, then start changing Start's color and cancel the drag. The first live Color write replaces the redo path. Cancel undoes Color and drops redo, so the original Add box is no longer redoable even though the color edit was canceled.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: design
- cause: live preview writes to committed history
- confidence: sure

## A canceled color drag can evict the oldest undo entry
- where: apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx:41 (BoxColorSlider)
- scenario: Make 20 undoable edits, then start a color drag and cancel it. The temporary Color entry pushes the oldest edit past the 20-entry cap. Undoing and dropping Color leaves only 19 of the original edits, while cancel should preserve all 20.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: design
- cause: live preview consumes bounded history capacity
- confidence: sure

## Recolor fails when one of the boxes is locked
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:49 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. The paint-order walk includes locked boxes and emits a setData op for Work. The scene refuses that update, so the command cannot complete its rotation. It should either rotate only editable boxes or be disabled with a reason before running.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/commands.ts
- size: function
- cause: recolor includes locked nodes
- confidence: sure

## Opening a scene document trusts foreign node payloads
- where: apps/guide-stoat/src/steps/16-tools/file.ts:29 (openFromFile)
- scenario: Open a generic Weasel scene document containing a box-role mark on the Boxes layer with ordinary rect geometry and no Stoat fill. The envelope decoder only checks the generic snapshot shape. Stoat installs the scene, then BOX_PAINTER reads the missing fill as a Stoat Fill. Open should reject incompatible payloads before replacing the document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic type arguments substitute for payload validation
- confidence: likely

## Resizing a box leaves its label centered in the old bounds
- where: apps/guide-stoat/src/steps/16-tools/drawBox.ts:69 (LABEL_PAINTER)
- scenario: Select Start with the kit resize preset and shrink it from 120 by 80 to 60 by 40 using its bottom-right handle. The label painter still centers at local (60, 40), on the resized box's bottom-right corner, instead of (30, 20). A box drawn with the Box tool also retains its original label dimensions when resized.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx, apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx, apps/guide-stoat/src/steps/16-tools/edits.ts
- size: design
- cause: label owns fixed geometry independent of its box
- confidence: sure

## An earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/16-tools/file.ts:29 (openFromFile)
- scenario: Choose a large saved document, then invoke Open again while its File.text() is pending and choose a smaller document. If the smaller read finishes first, it is loaded and reported, then the older request overwrites it along with its history. Only the latest accepted Open should update the scene and status.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/16-tools/commands.ts
- size: function
- cause: overlapping asynchronous opens lack request ownership
- confidence: likely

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
<!-- done: 7 findings, files read: 20 -->

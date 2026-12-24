## Canceling a color drag puts the canceled color in Redo
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:45 (StartColor)
- scenario: Drag Start from blue to purple and cancel the pointer gesture. Undo restores blue, but Redo and the history list can now reapply purple. If Redo already contained an undone Add box, the first preview write also discards that branch. Canceling should leave both the color and history as they were before the drag.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/edits.ts
- size: design
- cause: live previews write to durable undo history
- confidence: sure

## Paint offers to edit a locked box
- where: apps/guide-stoat/src/steps/13-bindings/paint.ts:22 (boxesIn)
- scenario: Lock Start in Paint order, then select Start in Boxes. Paint stays enabled because the list can select locked nodes and the predicate checks only the data role. Paint then submits a data update that the scene's lock guard refuses. With Start and an unlocked box selected together, the locked operand can also prevent the batch from painting the unlocked one.
- evidence: read
- severity: medium
- size: function
- cause: operand filter ignores effective locks
- confidence: sure

## Selection catches the transparent corners of a rounded box
- where: apps/guide-stoat/src/steps/13-bindings/drawBox.ts:45 (BOX_PAINTER)
- scenario: Click near the outer corner of Start, inside its pose but clear of the rounded stroke and fill. The shape has no silhouette, so the hit test accepts the rectangular corner as Start. The selection binding should only select Start where its rounded shape can be hit.
- evidence: read
- severity: low
- size: function
- cause: rounded paint has no matching silhouette
- confidence: sure

## Opening a large file can overwrite a newer Open
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:29 (openFromFile)
- scenario: Choose a large saved document and immediately open a small one while the first File.text read is pending. If the small read finishes first, its scene and history appear, then the earlier request replaces them and overwrites the status. The latest Open should determine the displayed document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/commands.ts
- size: function
- cause: concurrent opens commit in read completion order
- confidence: sure

## A short frame can collapse the sidebar while the canvas still scrolls
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.css:50 (.stoat-body)
- scenario: Shorten the demo frame until the wrapped toolbar uses nearly all its height. The flex body can shrink to zero while the canvas and log overflow to their intrinsic height. The outer scroll reveals the canvas, but the sidebar is stretched to the collapsed body and clips its panels inside its own scrollport.
- evidence: read
- severity: medium
- size: line
- cause: body allows less height than its canvas and log require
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

<!-- done: 5 findings, files read: 16 -->

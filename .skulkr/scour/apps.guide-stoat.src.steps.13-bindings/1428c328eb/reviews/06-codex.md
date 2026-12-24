## Canceling a Start color drag leaves the canceled change redoable
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:45 (StartColor)
- scenario: Drag Start's slider to a different color and cancel the pointer gesture. The callback undoes the recorded Color entry, leaving it in the History list where Redo or a history jump can reapply the canceled color. If redo entries existed before the drag, recording that preview also discards them. Cancel should restore the pre-gesture history and fill.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/edits.ts
- size: design
- cause: live edits enter persistent history
- confidence: sure

## Paint enables the action for locked boxes
- where: apps/guide-stoat/src/steps/13-bindings/paint.ts:22 (boxesIn)
- scenario: Lock Start in Paint order and select it from Boxes, whose row action still calls applyClick. Paint accepts it because both the enabled check and the write filter consider only its role. Start's color slider and Recolor both exclude locked boxes. Paint should refuse this selection and exclude locked boxes from mixed selections.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/paint.ts
- size: line
- cause: operand filter omits effective locks
- confidence: sure

## Open accepts invalid Stoat box data and replaces the live document
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:29 (openFromFile)
- scenario: Save a Stoat document, remove the Start node's fill from the saved scene while leaving its role as box, and open it. The generic decoder validates node structure but leaves data opaque. loadState replaces the live document, and StartColor then reads data.fill.paint through colorIndexOf and throws during render. Open should reject the invalid box before replacing the document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/file.ts
- size: function
- cause: generic decode used as application validation
- confidence: sure

## The sidebar resize range pushes panels outside the frame
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:62 (StoatEditor)
- scenario: In a 900px-wide frame, widen the sidebar to 480px. The fixed 560px stage and non-shrinking sidebar already need 1040px before the handle and padding, so the panels extend past the editor and require horizontal scrolling. The seam's maximum should fit the space left beside the canvas.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx, apps/guide-stoat/src/steps/13-bindings/Stoat.css
- size: function
- cause: resize bounds ignore available width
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
<!-- done: 4 findings, files read: 16 -->

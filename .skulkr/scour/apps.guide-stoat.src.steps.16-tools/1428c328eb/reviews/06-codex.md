## Canceling a color drag loses the redo branch
- where: apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx:39 (BoxColorSlider)
- scenario: Add a box, undo that addition, then move Start's color slider and press Escape. The first live Color write replaces the redo branch. Undoing Color and dropping redo on cancellation restores the fill but leaves the addition unavailable to redo. Cancel should preserve the history that existed before the drag.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: design
- cause: live input writes to committed history before the edit is accepted
- confidence: sure

## A canceled color drag evicts the oldest undo entry at capacity
- where: apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx:39 (BoxColorSlider)
- scenario: Fill Stoat's 20-entry undo history, then change Start's color in a drag and cancel. The live Color entry pushes the oldest edit out of the bounded stack. Undoing and dropping Color leaves only 19 entries, even though the drag was canceled.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: design
- cause: the provisional edit consumes a committed history slot
- confidence: sure

## The sidebar can be resized beyond the available width
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:72 (SIDE)
- scenario: In a 900px-wide host, widen Panels toward 480px. The 560px stage and nonshrinking sidebar already need 1040px before the handle and padding, so the sidebar extends beyond the host instead of staying at the right edge with its controls in view.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.css
- size: design
- cause: resize limit ignores available layout width
- confidence: sure

## The minimum panel width clips the overview
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:289 (StoatEditor)
- scenario: Drag Panels to the allowed 200px minimum. The 240px overview canvas overflows the sidebar even before panel padding, requiring sideways scrolling to see the whole overview. The allowed sizes should keep the overview visible.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.css
- size: line
- cause: fixed overview width exceeds minimum sidebar width
- confidence: sure

## Add box stays enabled when its destination layer is locked
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:160 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while the row still has space, then click Add box or press B. The enabled predicate accepts the command, but scene.add rejects writes to the locked layer. The action should refuse with the layer lock as its reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: line
- cause: enablement checks capacity alone
- confidence: sure

## One locked box prevents Recolor from running
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:49 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. The command still appears enabled and submits a fill write to Work, which the scene refuses. The command should either refuse up front or rotate the fills of editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/commands.ts
- size: function
- cause: fill rotation includes locked destinations without checking lock state
- confidence: sure

## Open accepts invalid box data that breaks the editor after loading
- where: apps/guide-stoat/src/steps/16-tools/file.ts:29 (openFromFile)
- scenario: Save a Stoat file, remove Start's fill field from its JSON data, and open it. The generic decoder checks the scene envelope and node structure but does not validate Stoat's box data. Loading replaces the current scene and the next toolbar render dereferences data.fill.paint. Open should reject the invalid box before changing the current scene.
- evidence: read
- severity: medium
- size: function
- cause: generic scene decoding does not enforce app data invariants
- confidence: sure

## Boxes' own move drags a turned group's child off the pointer path
- where: apps/guide-stoat/src/steps/16-tools/move.ts:28 (moveBoxesAction)
- scenario: Choose Turn group, switch Drag with to Boxes' own move, select Work in the box list, and drag it horizontally. The action adds the world delta to Work's parent-local pose, so the turned parent rotates that displacement in both the preview and the commit. Work should travel horizontally with the pointer.
- evidence: read
- severity: medium
- size: function
- cause: world translation used as parent-local translation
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

<!-- done: 8 findings, files read: 20 -->

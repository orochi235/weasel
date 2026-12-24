## Canceling a color drag destroys the preexisting redo stack

- where: apps/guide-stoat/src/steps/16-tools/BoxColorSlider.tsx:41 (BoxColorSlider)
- scenario: Add a box, undo it, then move Start's color slider and cancel the pointer gesture. The first live color write evicts the redoable Add box. Undoing the Color entry and dropping redo restores the fill but leaves Add box no longer redoable. Cancel should preserve the history that existed before the gesture.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/edits.ts
- size: design
- cause: live preview writes directly into undo history
- confidence: sure

## Sidebar can be resized until its controls extend past the editor

- where: apps/guide-stoat/src/steps/16-tools/Stoat.css:45 (.stoat-body)
- scenario: At an editor width of 1000 CSS px, drag the panel seam to 480 px. The main column still needs at least the 560 px canvas, the sidebar does not shrink, and the seam and outer padding need additional room. The body overflows its frame instead of keeping the panel and its controls within the editor.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx
- size: design
- cause: independent fixed canvas and sidebar widths with no fit or overflow policy
- confidence: sure

## Resizing a box leaves its label centered on the old rectangle

- where: apps/guide-stoat/src/steps/16-tools/drawBox.ts:65 (LABEL_PAINTER)
- scenario: Select Start and use the default kit resize to widen it substantially with its right handle. The label is a child with its own 120-by-80 pose and the text command centers in that pose. The text stays near its old position instead of remaining centered in the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx, apps/guide-stoat/src/steps/16-tools/edits.ts, apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx
- size: design
- cause: label placement uses independently stored dimensions
- confidence: likely

## Locking one box makes Recolor fail for the entire scene

- where: apps/guide-stoat/src/steps/16-tools/edits.ts:49 (recolor)
- scenario: Lock Work through Paint order and invoke Edit → Recolor. The enabled command still builds a setData op for Work. The scene's lock guard refuses that write, so the batch fails instead of recoloring the editable boxes or disabling Recolor with a reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/commands.ts
- size: function
- cause: recolor operands bypass the scene's lock check
- confidence: sure

## Open installs node data that the editor cannot read

- where: apps/guide-stoat/src/steps/16-tools/file.ts:30 (openFromFile)
- scenario: Save a Stoat document, then open a copy whose Start node has JSON data set to null. The generic document decoder checks snapshot structure and accepts that payload, and loadState installs it. On the subsequent render SelectionList reads Start's data.role and throws instead of Open rejecting the document and preserving the current scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked application data at the document boundary
- confidence: sure

## Zoom in can zoom out after wheel zoom

- where: apps/guide-stoat/src/steps/16-tools/commands.ts:31 (commandsOf)
- scenario: Wheel-zoom the main canvas beyond 400% using the canvas's default zoom bounds, then click Zoom in. The command clamps the result to 400%, decreasing the scale. The opposite happens when clicking Zoom out below 25%. The command and wheel should use consistent limits.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx
- size: function
- cause: separate zoom limits for wheel and command paths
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

<!-- done: 6 findings, files read: 20 -->

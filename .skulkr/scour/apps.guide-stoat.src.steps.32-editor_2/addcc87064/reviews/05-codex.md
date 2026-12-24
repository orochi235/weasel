## The overview allows resizing below Stoat's minimum
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:299 (StoatEditor)
- scenario: Select the same box in the two editable canvases and drag a resize handle inward. The main canvas stops at 60 by 40 through DRAG_OPTIONS, but the overview never receives those options and can commit a smaller box to the shared scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: line
- cause: resize options omitted from overview
- confidence: sure

## The 100% command jumps from the current page to the world origin
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:58 (useCommands)
- scenario: Visit page 2 and choose 100%. Assigning HOME_VIEW changes the pan as well as the scale, so the canvas shows page 1 instead of magnifying the page being edited. The adjacent zoom commands use the canvas center as their anchor.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts
- size: line
- cause: full view reset in a scale command
- confidence: sure

## A modified click on a connection handle has no handler
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:121 (connectContribution)
- scenario: Hold Shift or Ctrl before pressing a handle, then release without crossing the drag threshold. The handle claims the pointer press and the click binding matches only unmodified input, so the claimed click is dropped and can log the development warning the grab action is meant to prevent.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/connect.ts
- size: line
- cause: click modifier coverage differs from drag modifier coverage
- confidence: sure

## Hidden boxes can capture connection snapping
- where: apps/guide-stoat/src/steps/32-editor/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Place two boxes with nearby centers, then hide one in the tree and drag a connection inside the visible box near the hidden center. The snap source still offers the hidden box's center because renderOrderNodes includes hidden nodes and drawnBox still gives their geometry. The endpoint can jump to an invisible target, even outside the visible box, where the drop picker finds no box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/centers.ts
- size: line
- cause: snap targets lack the scene visibility gate
- confidence: sure

## An earlier Open can replace a newer document
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:41 (useCommands)
- scenario: Choose a large Stoat JSON file and invoke New after the picker closes while file.text() is pending. New loads the starter document immediately, but the earlier Open can then replace it and its history. The open helper mutates the live scene before its promise resolves, so guarding only the status callback would still lose the newer document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts, apps/guide-stoat/src/steps/32-editor/file.ts
- size: design
- cause: asynchronous Open has no document replacement guard
- confidence: sure

## Paste reports the first omission reason as if it explains every omission
- where: apps/guide-stoat/src/steps/32-editor/clipboard.ts:20 (omissionNote)
- scenario: Paste a selection containing a link whose endpoints were omitted and a child whose container could not be pasted. The status combines the full omission count with the first reason, leaving the second cause undisclosed and attributing the same cause to both.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/clipboard.ts
- size: function
- cause: only the first omission reason is summarized
- confidence: likely

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/StylePanel.tsx
apps/guide-stoat/src/steps/32-editor/TreePanel.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/centers.ts
apps/guide-stoat/src/steps/32-editor/clipboard.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/cursors.ts
apps/guide-stoat/src/steps/32-editor/document.ts
apps/guide-stoat/src/steps/32-editor/drawBox.ts

<!-- done: 6 findings, files read: 11 -->

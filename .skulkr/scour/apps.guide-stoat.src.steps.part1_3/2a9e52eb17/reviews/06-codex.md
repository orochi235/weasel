## Returning to the outside-palette stop leaves the wrong live preview
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:165 (previewColor)
- scenario: Recolor puts Done's gradient on Start. Drag Start's slider into the palette, then back to the left endpoint and hold it there. The box continues to show the last palette color until the gesture ends, although that endpoint represents the gradient.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: function
- cause: preview ignores the outside-palette stop after a journal starts
- confidence: sure

## Open calls the loaded callback before restoring the saved history
- where: apps/guide-stoat/src/steps/11-save/file.ts:48 (openFromFile)
- scenario: Open a saved scene with undo entries and pass an onLoaded callback that reads scene.canUndo() to initialize its controls. The callback sees the empty history from loadState even though the command then reports history restored.
- evidence: read
- severity: low
- fix:
- size: line
- cause: completion callback precedes history restore
- confidence: sure

## Save can export an uncommitted color preview without its undo entry
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:17 (saveToFile)
- scenario: Keep a color slider drag active with a touch pointer, then activate Save with another pointer. The snapshot contains the previewed fill, while serializeHistory reads the main history and omits the open journal. Reopening the download cannot undo the preview as a Color edit. The Save action in step 11 already refuses this state.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/commands.ts
- size: function
- cause: missing active-journal save gate
- confidence: sure

## Opening a Stoat document with page nodes crashes the Boxes list
- where: apps/guide-stoat/src/steps/11-save/SelectionList.tsx:13 (listedOf)
- scenario: In step 23 delete the Lane, whose custom layout would otherwise block loading in the earlier editor, and save the document. Open it in step 11 or 12. The saved page run and pages live on the boxes layer and have undefined data by the core page-node contract. The list reads n.data.role before checking the node's kind and throws during render. A later chapter's unsupported document should be refused before replacing the current one, or its structural nodes should be handled safely.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/file.ts, apps/guide-stoat/src/steps/12-gestures/file.ts, apps/guide-stoat/src/steps/11-save/edits.ts, apps/guide-stoat/src/steps/12-gestures/edits.ts
- size: design
- cause: generic document decoding assumes the chapter's narrower scene schema
- confidence: likely

## The sidebar can take the canvas's entire width
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:155 (StoatEditor)
- scenario: Open step 11 in a 220 CSS-pixel-wide docked browser pane. Once padding leaves at most 205 pixels in the body, sideMin and sideMax both become the body width minus the seam. The stage can shrink to zero, leaving no canvas to draw on or interact with.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/Stoat.css
- size: function
- cause: sidebar bounds reserve no space for the stage
- confidence: sure

## A missed pointer release lets the gesture log report a drag with no button held
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:94 (watchGestures)
- scenario: Start a mouse press on the canvas, lose its release outside the watched document without a window blur, then move the mouse over the canvas. The watcher still has the pointer id and feeds the button-up move to the recognizer as travel from the old press. A buffered press can then appear in the log as a drag although the mouse button is already up.
- evidence: read
- severity: low
- fix:
- size: function
- cause: held-pointer tracking ignores moves that reveal a lost release
- confidence: likely

## Files read

apps/guide-stoat/src/steps/08-selection/edits.ts
apps/guide-stoat/src/steps/08-selection/groups.ts
apps/guide-stoat/src/steps/11-save/SelectionList.tsx
apps/guide-stoat/src/steps/11-save/Stoat.css
apps/guide-stoat/src/steps/11-save/Stoat.tsx
apps/guide-stoat/src/steps/11-save/commands.ts
apps/guide-stoat/src/steps/11-save/edits.ts
apps/guide-stoat/src/steps/11-save/file.ts
apps/guide-stoat/src/steps/11-save/menus.ts
apps/guide-stoat/src/steps/11-save/paint.ts
apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx
apps/guide-stoat/src/steps/12-gestures/Stoat.css
apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
apps/guide-stoat/src/steps/12-gestures/commands.ts
apps/guide-stoat/src/steps/12-gestures/edits.ts
apps/guide-stoat/src/steps/12-gestures/file.ts
apps/guide-stoat/src/steps/12-gestures/watchGestures.ts
apps/guide-stoat/src/steps/13-bindings/DispatchLog.tsx

<!-- done: 6 findings, files read: 18 -->

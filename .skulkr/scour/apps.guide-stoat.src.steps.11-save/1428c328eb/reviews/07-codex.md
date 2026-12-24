## The color slider shifts its scale during a drag from a custom fill
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:209 (StoatEditor)
- scenario: Recolor once to give Start the gradient, then drag its slider to choose a palette color. The first accepted preview sets a palette fill and changes the rendered slider minimum from -1 to 0. The drawn thumb now uses the new scale while the drag still uses the scale captured at press. The displayed track should agree with the active drag.
- evidence: read
- severity: low
- size: function
- cause: gesture bounds derived from previewed value
- confidence: sure

## Opening another scene document trusts its data as Stoat data
- where: apps/guide-stoat/src/steps/11-save/file.ts:29 (openFromFile)
- scenario: Choose a scene-document JSON file saved by another Weasel app. The decoder checks the shared envelope and scene structure, while the generic arguments are compile-time only. It can accept a document with different layer or node conventions and replace the editor's current document and history. Open should check that the snapshot is supported by this editor before replacing the current document.
- evidence: read
- severity: medium
- size: design
- cause: shared envelope validation used as application schema validation
- confidence: sure

## Save can pair a live slider preview with history that omits that edit
- where: apps/guide-stoat/src/steps/11-save/file.ts:18 (saveToFile)
- scenario: Put keyboard focus on Save, drag Start's slider thumb with a pointer while retaining focus, and activate Save with the keyboard before releasing. The snapshot includes the journal's preview color, while serializeHistory reads the main history stack. Reopening can restore the preview color without an undo entry for the edit that produced it, even if the original drag was canceled. Save should capture a coherent committed document and history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: save is enabled while a preview journal is open
- confidence: likely

## A slower earlier Open can replace a document opened later
- where: apps/guide-stoat/src/steps/11-save/file.ts:30 (openFromFile)
- scenario: Choose a large saved file, then choose a smaller file on a second Open while the first file's asynchronous text read is pending. If the smaller file completes first, it loads and reports success. The earlier read can then finish and overwrite both the scene and the status. An older request should never replace a newer successfully opened document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: overlapping opens have no ordering check
- confidence: sure

## Files read

apps/guide-stoat/src/steps/11-save/ActionButton.tsx
apps/guide-stoat/src/steps/11-save/HistoryPanel.tsx
apps/guide-stoat/src/steps/11-save/PageCaption.tsx
apps/guide-stoat/src/steps/11-save/SelectionList.tsx
apps/guide-stoat/src/steps/11-save/Stoat.css
apps/guide-stoat/src/steps/11-save/Stoat.tsx
apps/guide-stoat/src/steps/11-save/TreePanel.tsx
apps/guide-stoat/src/steps/11-save/commands.ts
apps/guide-stoat/src/steps/11-save/drawBox.ts
apps/guide-stoat/src/steps/11-save/edits.ts
apps/guide-stoat/src/steps/11-save/file.ts
apps/guide-stoat/src/steps/11-save/menus.ts
apps/guide-stoat/src/steps/11-save/paint.ts

<!-- done: 4 findings, files read: 13 -->

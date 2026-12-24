## An incompatible scene document can replace the open document before Stoat discovers invalid box data
- where: apps/guide-stoat/src/steps/11-save/file.ts:29 (openFromFile)
- scenario: Save a Stoat document, remove the Start node's fill from its data in the JSON, then open it. The document decoder checks the snapshot structure and leaves app data opaque. loadState can replace the current scene, then colorIndexOf dereferences data.fill.paint during render and the chapter error boundary takes over. Open should report the invalid document and preserve the previously open scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/file.ts
- size: design
- cause: generic scene decoding is used as app schema validation
- confidence: sure

## Older Stoat saves lose their occupied Add box slots
- where: apps/guide-stoat/src/steps/11-save/edits.ts:29 (nextSlot)
- scenario: Open a file made by this chapter before commit 1e1241c15c after pressing Add box once. The saved Box 1 has an automatically generated ID and already sits at (40, 180). Press Add box in the current chapter and a second Box 1 is placed exactly over it because row-0 is absent. The existing box should still occupy the first slot, including after loading an older save.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/edits.ts, apps/guide-stoat/src/steps/11-save/file.ts
- size: design
- cause: slot occupancy switched to fixed IDs without a legacy read path
- confidence: sure

## Save can pair a slider preview with history that omits it
- where: apps/guide-stoat/src/steps/11-save/file.ts:18 (saveToFile)
- scenario: Keep a Start color drag active after moving the thumb, then activate Save with a second touch. The preview is already written to the live scene, while its undo entry still belongs to the open color journal. The envelope fingerprints the preview scene and serializes the main history stack, so reopening can restore the preview color without an undo entry for it, even if the original gesture was canceled. Save should capture a consistent scene and history at an edit boundary.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts, apps/guide-stoat/src/steps/11-save/Stoat.tsx
- size: function
- cause: save is available during a live scene journal
- confidence: likely

## An earlier Open can overwrite a later one
- where: apps/guide-stoat/src/steps/11-save/commands.ts:54 (commandsOf)
- scenario: Pick a large Stoat save from a slow or syncing volume, then invoke Open again while the first file's text is being read and pick a small local save. If the second read finishes first, it loads and reports success, then the first completion replaces the document and status. Open should serialize requests or let only the current request load and report.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts, apps/guide-stoat/src/steps/11-save/file.ts
- size: function
- cause: asynchronous opens share an unguarded scene and status callback
- confidence: likely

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

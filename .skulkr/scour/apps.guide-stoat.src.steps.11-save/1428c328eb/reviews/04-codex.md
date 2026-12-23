## Open can replace the current scene with data Stoat cannot render
- where: apps/guide-stoat/src/steps/11-save/file.ts:29 (openFromFile)
- scenario: Save a Stoat file, remove the Start node's fill in a JSON editor, and open it → the generic decoder accepts the envelope because it does not validate application data. The in-place load replaces the current document, then colorIndexOf reads `data.fill.paint` during the next render and throws. Open should report the invalid box and preserve the current document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/drawBox.ts
- size: design
- cause: generic document validation leaves Stoat data unchecked
- confidence: sure

## An earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/11-save/file.ts:29 (openFromFile)
- scenario: Choose a large local document, then use Open again and select a small document while the first file's text is still being read → if the first read finishes last, it replaces the second document and its status, potentially discarding intervening edits. The latest Open should determine which document is applied.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: overlapping asynchronous reads have no ownership check
- confidence: sure

## Save can persist a slider preview without its undo entry
- where: apps/guide-stoat/src/steps/11-save/file.ts:18 (saveToFile)
- scenario: Preview a new Start color by holding the slider with one touch, tap Save with a second touch, then cancel the slider edit → the file contains the canceled color because the journal writes it to the live scene, but serializeHistory only exports the main stack. Loading reports paired history even though the saved color has no corresponding undo entry. Save should take the last committed state or wait for the journal to close.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx, apps/guide-stoat/src/steps/11-save/commands.ts
- size: design
- cause: live scene snapshot paired with committed history during a journal
- confidence: likely

## Rounded boxes register their empty corners as hits
- where: apps/guide-stoat/src/steps/11-save/drawBox.ts:45 (BOX_PAINTER)
- scenario: Click just inside an unrotated Start box's top-left pose corner, in the backdrop-colored wedge outside its rounded stroke → the box registers a hit because its painter supplies no silhouette and the picker accepts the pose rectangle. Picking should follow the rounded path and its stroke within the normal pick tolerance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: painter defines a rounded draw path without its picking silhouette
- confidence: sure

## The color slider changes scale during a drag from a custom fill
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:209 (StoatEditor)
- scenario: Paint Start a custom color outside the palette, then slowly drag its color slider until the first palette color is previewed → the rendered range switches from -1–5 to 0–5, so the thumb jumps back to the start of the rail. The active drag still maps pointer coordinates against its captured -1–5 range, leaving the thumb and pointer out of alignment. Keep the displayed and input scales in agreement throughout the edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slider minimum derived from the live preview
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

<!-- done: 5 findings, files read: 13 -->

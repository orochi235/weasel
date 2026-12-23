## Open accepts scene documents whose node data Stoat cannot render
- where: apps/guide-stoat/src/steps/11-save/file.ts:29 (openFromFile)
- scenario: Open a scene document saved through the core encoder by another Weasel editor with null node data. The generic decode checks the snapshot envelope and structure, then the scene gets replaced. Stoat's painters dereference node.data.role and can throw during rendering. Open should reject incompatible documents before replacing the current one.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/drawBox.ts
- size: design
- cause: unchecked application data at the file boundary
- confidence: sure

## A slower Open can overwrite the result of a later Open
- where: apps/guide-stoat/src/steps/11-save/file.ts:29 (openFromFile)
- scenario: Choose a large saved file, then choose a small saved file through Open while the first file is still being read. If the small read finishes first, the larger read can subsequently replace the scene, history, and status. The result should follow the latest Open request or the UI should serialize requests.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: uncoordinated asynchronous loads
- confidence: sure

## The canvas and sidebar overflow narrow guide frames
- where: apps/guide-stoat/src/steps/11-save/Stoat.css:51 (.stoat-body)
- scenario: Open Stoat in a 700px-wide guide frame. The 560px canvas and 260px sidebar both refuse to shrink, and the seam and outer padding require additional width. Part of the sidebar falls outside the frame, with no responsive layout or local horizontal scrolling on the body.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx
- size: design
- cause: fixed-width nonshrinking children in a single flex row
- confidence: sure

## Save during a color drag writes a fill that its history cannot undo
- where: apps/guide-stoat/src/steps/11-save/commands.ts:50 (commandsOf)
- scenario: Keep Start's color slider mid-drag after previewing purple and activate File → Save with the keyboard. The scene snapshot includes the live purple fill. The Color entry is still in the slider journal, while serializeHistory reads the main engine stack. Reopening the file shows purple without the undo entry for that change. Save should capture a consistent document and history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/Stoat.tsx, apps/guide-stoat/src/steps/11-save/file.ts
- size: design
- cause: persistence runs against an open preview journal
- confidence: sure

## Add box stays enabled when the loaded scene has no boxes layer
- where: apps/guide-stoat/src/steps/11-save/edits.ts:32 (canAddBox)
- scenario: Open a valid scene document containing just the backdrop layer. Once the snapshot replaces the layer stack, canAddBox finds a free slot and no locked boxes layer. Add box then attempts to write to the absent boxes layer and the scene rejects the insertion. The action should report the missing destination or the file should be refused before loading.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/file.ts
- size: line
- cause: missing layer treated as an unlocked layer
- confidence: sure

## A colon-prefixed node ID aliases a layer control
- where: apps/guide-stoat/src/steps/11-save/TreePanel.tsx:46 (TreePanel)
- scenario: Open a document from a typed scene producer with a box whose node ID is layer:boxes. Its row shares the Boxes layer row's ID. Clicking the box row's visibility control changes the entire layer instead of the box. Row IDs and routing should distinguish arbitrary node IDs from layer IDs.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/11-save/TreePanel.tsx
- size: function
- cause: layer prefix shares the raw node ID namespace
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
<!-- done: 6 findings, files read: 13 -->

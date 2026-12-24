## The Start color slider reports a swatch that the box does not have
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:212 (StoatEditor)
- scenario: Select Start and give it a custom fill using the Style panel → colorIndexOf returns -1 and the slider announces the first preset swatch as the current value. The control should indicate that the fill is outside its palette.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unknown palette index clamped to first swatch
- confidence: sure

## Deleting Start leaves an enabled color slider that cannot edit anything
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:209 (StoatEditor)
- scenario: Select Start and delete it → the Start color slider remains enabled, reports the first swatch and accepts input, while setBoxColor returns immediately because the node is gone. The control should be unavailable while it has no target.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: missing target availability check
- confidence: sure

## Canceling a Start color drag keeps the preview and leaves its history entry open
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:213 (StoatEditor)
- scenario: Move the Start color thumb and press Escape → onInput has already written the new fill into history. Slider calls onCancel without onChange, so the fill stays changed and the next color drag can fold into the canceled drag's unsealed entry. Cancel should restore the pre-drag fill and leave no history entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/edits.ts
- size: design
- cause: durable writes during preview without cancellation
- confidence: sure

## Clicking a hidden or locked box row clears the current selection
- where: apps/guide-stoat/src/steps/25-followers/SelectionList.tsx:70 (SelectionList)
- scenario: Hide Work in Paint order, select Start, then click Work in Boxes → the row submits a replacement selection containing only Work. The scene rejects hidden nodes and ends up with an empty selection. An unavailable row should leave Start selected.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unavailable nodes are passed to the replacement click policy
- confidence: sure

## Switching canvases leaves dispatches from the previous scope in the active log
- where: apps/guide-stoat/src/steps/25-followers/DispatchLog.tsx:75 (DispatchLog)
- scenario: Trigger a binding on the main canvas, then activate the overview and trigger a binding there → the effect switches to the overview's trace but retains the main canvas's rows. The log presents both without a scope label, including keymap candidates from a scope that is no longer active. The active trace's rows should be shown together.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: rows outlive the trace that produced them
- confidence: likely

## The dispatch log collapses to zero height in a short window
- where: apps/guide-stoat/src/steps/25-followers/Stoat.css:94
- scenario: Shorten the window until the toolbar, palette and 320px canvas consume the app's available height → the log shrinks to zero because it has flex growth with a zero minimum. The outer step can scroll to the canvas overflow, but there is still no log viewport to scroll through the recorded rows.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: scroll viewport can shrink to zero
- confidence: sure

## Paint order moves same-layer descendants ahead of earlier painted nodes
- where: apps/guide-stoat/src/steps/25-followers/TreePanel.tsx:35 (layerRow)
- scenario: Open a valid scene with a boxes-layer group whose first child is a backdrop-layer group containing box A and whose second child is box B on the boxes layer → the scene's boxes layer paints A before B in tree preorder. The panel puts B under the first group and A after the whole group as a separate layer root, showing B before A.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: hierarchy cut at every immediate layer mismatch
- confidence: sure

## Files read

apps/guide-stoat/src/steps/25-followers/ActionButton.tsx
apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
apps/guide-stoat/src/steps/25-followers/DispatchLog.tsx
apps/guide-stoat/src/steps/25-followers/GridField.tsx
apps/guide-stoat/src/steps/25-followers/HistoryPanel.tsx
apps/guide-stoat/src/steps/25-followers/PageCaption.tsx
apps/guide-stoat/src/steps/25-followers/Preferences.tsx
apps/guide-stoat/src/steps/25-followers/SelectionList.tsx
apps/guide-stoat/src/steps/25-followers/Stoat.css
apps/guide-stoat/src/steps/25-followers/Stoat.tsx
apps/guide-stoat/src/steps/25-followers/StylePanel.tsx
apps/guide-stoat/src/steps/25-followers/TreePanel.tsx
apps/guide-stoat/src/steps/25-followers/arrange.ts

<!-- done: 7 findings, files read: 13 -->

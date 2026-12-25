## The sidebar extends beyond the editor at ordinary narrow widths
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:49 (.stoat-body)
- scenario: Open the editor in a 768px-wide frame with the default 260px sidebar. The 560px canvas, seam, sidebar and editor padding exceed the frame width. The sidebar cannot shrink and the body provides no horizontal scrolling, so the controls overflow the editor instead of fitting or scrolling within it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed-width canvas and nonshrinking sidebar in a single row
- confidence: sure

## The Boxes list can select a box immediately after hiding it cleared its selection
- where: apps/guide-stoat/src/steps/23-containers/SelectionList.tsx:72 (SelectionList)
- scenario: Select Start and hide it in Paint order. Hiding drops it from selection. Click Start in Boxes and the list puts the hidden node straight back into selection. Shift ranges through the same list can also include hidden nodes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: list activation and range order ignore effective visibility
- confidence: sure

## Hiding a page leaves its white sheet and caption visible
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:109 (StoatEditor)
- scenario: Turn off a page in Paint order. Its scene content disappears, but both canvases still paint the white sheet and the main canvas still captions it. Alt-clicking a page to show it alone similarly leaves the other sheets and captions visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paper and captions use all placed pages regardless of scene visibility
- confidence: sure

## Resizing a box in the overview bypasses the main canvas's minimum size
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:268 (StoatEditor)
- scenario: Select a box and resize it below 60 by 40 using the overview. The overview edits the same scene but omits the minimum-size behavior applied to the main canvas, so the main canvas displays the undersized box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: select-tool configuration supplied to only one editable canvas
- confidence: sure

## Canceling a Start color drag leaves its preview in the undo history
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:215 (StoatEditor)
- scenario: Move the Start color slider to another swatch, then cancel the pointer gesture. The slider reports cancellation, but the preview already wrote a Color entry. The new fill stays and the entry remains unsealed, allowing the next drag to fold into it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview writes directly to history and only the commit callback closes the edit
- confidence: sure

## The Start color slider reports a palette color for fills outside its palette
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)
- scenario: Apply a gradient or a custom solid fill to Start using Style. The slider sits at the first swatch and exposes that swatch's hex code as its current value even though Start has a different fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: out-of-palette state coerced to the first swatch for display
- confidence: sure

## Switching canvases can drop the dispatch that activated the new canvas
- where: apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx:80 (DispatchLog)
- scenario: With the main canvas active, initiate a matching gesture in the overview. If the overview records the dispatch before the log's effect switches subscriptions, the effect advances its cursor past the record without displaying it. In a production build the overview may have no watcher at the time and skip recording it altogether.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: design
- cause: subscription follows active scope after render and discards buffered entries on attachment
- confidence: likely

## Files read

apps/guide-stoat/src/steps/23-containers/ActionButton.tsx
apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx
apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx
apps/guide-stoat/src/steps/23-containers/GridField.tsx
apps/guide-stoat/src/steps/23-containers/HistoryPanel.tsx
apps/guide-stoat/src/steps/23-containers/PageCaption.tsx
apps/guide-stoat/src/steps/23-containers/Preferences.tsx
apps/guide-stoat/src/steps/23-containers/SelectionList.tsx
apps/guide-stoat/src/steps/23-containers/Stoat.css
apps/guide-stoat/src/steps/23-containers/Stoat.tsx
apps/guide-stoat/src/steps/23-containers/StylePanel.tsx
apps/guide-stoat/src/steps/23-containers/TreePanel.tsx
<!-- done: 7 findings, files read: 12 -->

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:114 (StoatEditor)
- scenario: Toggle page-1 or the page run off in Paint order. Its scene content disappears but the white paper remains on both canvases and its caption remains on the main canvas. The visibility control should hide the whole page presentation.
- evidence: read
- severity: medium
- size: function
- cause: paper and captions use placed geometry without effective visibility
- confidence: sure

## The Start color slider reports blue when Start has a different fill
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)
- scenario: Paint Start with the initial pale yellow after choosing a custom color outside the palette, or use Recolor to give it Done's gradient. The slider announces the first palette color and shows its thumb there even though Start has that other fill. Deleting Start also leaves the slider enabled and reporting blue, with its writes silently ignored.
- evidence: read
- severity: low
- size: function
- cause: missing target and off-palette fill both mapped to palette index zero
- confidence: sure

## The grid field promises CSS units it cannot read
- where: apps/guide-stoat/src/steps/23-containers/GridField.tsx:3 (SPACING_DISPLAY)
- scenario: Follow the comment and enter 2rem or 10vw. The field rejects the input because CSS_LENGTH_UNITS has only absolute units. The example should describe the absolute-unit restriction.
- evidence: read
- severity: low
- size: line
- cause: documented unit set exceeds the configured parser table
- confidence: sure

## Canceling a Start color drag leaves its history entry open
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:215 (StoatEditor)
- scenario: Drag Start's color slider, press Escape, then drag it again. Preview writes, including the slider's rollback, go through the same coalescing key. Escape bypasses the only callback that seals history, so the next drag can reuse the canceled drag's history entry. A canceled edit should leave no undo entry or open transaction.
- evidence: read
- severity: medium
- size: function
- cause: preview writes to history with sealing only on commit
- confidence: sure

## The sidebar can be resized narrower than its overview canvas
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:271 (StoatEditor)
- scenario: Drag Resize panels to its 200 px minimum. The overview stays 240 px wide even before panel padding, so its right side is outside the sidebar viewport and requires horizontal scrolling. The overview should fit the supported sidebar widths.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/prefs.ts
- size: function
- cause: fixed overview width exceeds the allowed minimum sidebar width
- confidence: sure

## The dispatch log can drop the input that switches canvases
- where: apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx:79 (DispatchLog)
- scenario: Start using the Overview after working in the main canvas. A matched dispatch in the new scope before the log's passive effect subscribes is lost. In a development build it is already in the new trace, but the initial cursor skips it. In a production build the trace may still have no watcher. The log should include the dispatch that activated the new canvas.
- evidence: read
- severity: medium
- size: design
- cause: watching only the active trace after render and skipping its backlog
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

<!-- done: 6 findings, files read: 12 -->

## Start's color slider reports blue for fills outside its palette
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)
- scenario: Select Start and give it a custom color or remove its fill in Style → the slider reports the first palette color (#9ecae1) even though Start has a different fill. Deleting Start produces the same slider value and leaves an apparently editable control whose edits do nothing.
- evidence: read
- severity: medium
- size: function
- cause: unrecognized fill and absent target both coerced to the first palette entry
- confidence: sure

## The dispatch log skips the input that switches canvases
- where: apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx:79 (DispatchLog)
- scenario: With the main canvas active, use the wheel over Overview. The wheel handler activates Overview and dispatches the wheel in the same event. The log switches traces in a React effect, takes the new trace's current cursor, and omits that wheel dispatch. In a production build the new trace may have no watcher at dispatch time either.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: design
- cause: trace watching follows scope activation asynchronously and starts at the tail
- confidence: sure

## Resizing through Overview bypasses the main canvas's minimum box size
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:268 (StoatEditor)
- scenario: Select Start and drag a resize handle inward in Overview. Overview is an editable canvas sharing the scene, but only the main canvas receives the 60-by-40 clamp, so Overview can shrink the same box below the editor's minimum.
- evidence: read
- severity: medium
- size: line
- cause: shared resize configuration omitted from Overview
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:109 (StoatEditor)
- scenario: Uncheck page-1 in Paint order. Its scene content disappears, but both canvases still paint its white sheet and the main canvas still labels it. The same mismatch occurs when hiding the page run or the boxes layer. Paper and captions should follow effective page visibility.
- evidence: read
- severity: medium
- size: function
- cause: page visuals use layout data without reading visibility
- confidence: sure

## The dispatch log collapses to zero height in a short window
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:93 (.stoat-dispatches)
- scenario: Shorten the browser window until the step picker, wrapped toolbar, and fixed 320px stage consume the available height. The app remains at 100% height and the log takes only the leftover space with a zero minimum. Dispatches still accumulate, but the log has no visible scrollport even when the outer step can scroll.
- evidence: read
- severity: medium
- size: line
- cause: scrollport has no minimum height beneath fixed-height siblings
- confidence: sure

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
<!-- done: 5 findings, files read: 12 -->

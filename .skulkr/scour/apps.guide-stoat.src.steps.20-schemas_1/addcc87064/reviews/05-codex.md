## Short editor frames collapse the dispatch log to zero height
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.css:96 (.stoat-dispatches)
- scenario: Open the editor in a frame with less room below the toolbars than the palette and 320px stage require, then press B → the nonshrinking stage uses the available height and the log can collapse to zero, leaving its records unreadable even though the log has overflow scrolling. The log needs reachable viewport space.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.css
- size: function
- cause: zero minimum log height with a fixed-height stage
- confidence: sure

## The dispatch log drops the wheel event that switches canvases
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:79 (DispatchLog)
- scenario: Use the main canvas and then wheel over the overview → the wheel handler activates the overview and dispatches within the same event, before the effect subscribes to that trace. In production the overview trace may have no watcher yet. If it is recording, the effect advances directly to its latest cursor without displaying that wheel record. The input that switches canvases should appear in the log.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx, apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: design
- cause: passive subscription to the active trace only
- confidence: sure

## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:95 (label)
- scenario: Select Start and drag its right edge outward → the box width changes, while the label still centers its text in its original 120px-wide pose. A box drawn with the box tool has the same problem because its label also stores the initial dimensions. The label should track the current box center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx, apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx, apps/guide-stoat/src/steps/20-schemas/edits.ts, apps/guide-stoat/src/steps/20-schemas/drawBox.ts
- size: design
- cause: label size captured at creation
- confidence: sure

## The overview bypasses the editor's minimum resize size
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:279 (StoatEditor)
- scenario: Select Start and drag a resize handle inward in the overview → that canvas can shrink the shared box below 60 by 40 because only the main canvas receives the clamp behavior. The same edit should respect the minimum on both canvases.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: line
- cause: resize options omitted from the overview
- confidence: sure

## The color slider reports blue when Start has another fill
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:223 (StoatEditor)
- scenario: Run Recolor on the initial scene → Start takes Done's gradient, but the slider falls back to the first stop and reports blue as its current value. After deleting Start it still presents the same value and accepts inputs that have no target. The control should distinguish a fill outside its palette from a palette value and disable editing when Start is absent.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: function
- cause: missing target and unmatched fills mapped to palette index zero
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/ActionButton.tsx
apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/HistoryPanel.tsx
apps/guide-stoat/src/steps/20-schemas/PageCaption.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/SelectionList.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 5 findings, files read: 10 -->

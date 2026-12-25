## The Start color slider reports blue for fills outside its palette
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)
- scenario: Apply a gradient or a custom solid fill to Start in Style → the toolbar slider moves to blue and announces the blue hex value, although Start has a different fill. Deleting Start also leaves the blue slider enabled, and using it silently does nothing.
- evidence: read
- severity: low
- size: function
- cause: missing and out-of-palette values fall back to a valid palette index
- confidence: sure

## The overview can resize boxes below Stoat's minimum size
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:268 (StoatEditor)
- scenario: Select a box and shrink it with a resize handle in the interactive overview → the shared scene can receive a box smaller than the main canvas's 60 by 40 minimum. Only the main canvas passes DRAG_OPTIONS, though both canvases edit the same boxes.
- evidence: read
- severity: medium
- size: line
- cause: overview omits the shared resize behavior
- confidence: sure

## Canceling a Start color drag can replace the original gradient with blue
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)
- scenario: Give Start a gradient in Style, drag its toolbar color slider to another stop, and cancel the drag → the slider restores its initial thumb value of zero through onInput, which writes solid blue. The full original fill should survive cancellation.
- evidence: read
- severity: medium
- size: function
- cause: slider rollback reconstructs paint from a lossy palette index
- confidence: sure

## The dispatch log can miss the input that switches canvases
- where: apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx:79 (DispatchLog)
- scenario: With the main canvas active, wheel over the overview → the wheel activates the overview and can resolve a binding before the effect subscribes to that canvas's trace. If the trace already recorded it, initializing the cursor at its end skips the wheel. In production the new trace also has no watcher yet. The matched wheel should appear in the log.
- evidence: read
- severity: low
- size: function
- cause: trace recording and subscription follow active-scope changes in a passive effect
- confidence: likely

## Widening the sidebar can push its controls outside the editor frame
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:56 (.stoat-side)
- scenario: Set Panels Width to 480 in a 900-pixel-wide editor → the 560-pixel stage, seam, fixed-width sidebar and app padding exceed the frame. The horizontal body provides no overflow scrolling, so the sidebar's right-side controls cannot be reached within a clipped host.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.css, apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: fixed canvas and nonshrinking sidebar have no shared width constraint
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

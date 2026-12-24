## The dispatch log skips the wheel event that switches canvases

- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:79 (DispatchLog)
- scenario: Scroll over the Overview after using the main canvas. Wheel routing activates the Overview and dispatches within the same event. The log is still subscribed to the main canvas during that dispatch. If the Overview trace recorded the event, the new effect starts at the trace's tail and skips it. If production tracing was idle there, the event was never recorded. The log should show the matching wheel dispatch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: design
- cause: passive subscription follows the active canvas after dispatch
- confidence: sure

## Start's color slider reports blue for fills outside its palette

- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:223 (StoatEditor)
- scenario: Paint Start with a custom color or run Recolor once on the initial scene to give Start the gradient. The slider moves to the blue stop and exposes blue as its value text even though Start has a different fill. It should represent the fill as outside the palette.
- evidence: read
- severity: low
- size: function
- cause: unmatched palette index coerced to the first stop
- confidence: sure

## Overview resizing bypasses the main canvas's box size limits

- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:273 (StoatEditor)
- scenario: Use the shared Select tool to resize a box below 60 by 40 in the Overview. The Overview edits the same nodes but omits the main canvas's resize behavior, so the result can violate the minimum enforced when resizing that box in the main canvas.
- evidence: read
- severity: medium
- size: line
- cause: resize behavior supplied to only one editable view
- confidence: sure

## Fractional major-line counts put accents between grid lines

- where: apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx:22 (AccentField)
- scenario: Enter 2.5 in Major line every with the default 20 px grid. The number field accepts the fraction within the range, and the grid draws a dark line at 50 px between the 40 px and 60 px grid lines. A count of grid lines should resolve to a whole number, with accents on grid lines.
- evidence: read
- severity: low
- size: line
- cause: step controls keyboard increments without quantizing typed values
- confidence: sure

## The dispatch log collapses to zero height in a short window

- where: apps/guide-stoat/src/steps/20-schemas/Stoat.css:93 (.stoat-dispatches)
- scenario: Open the chapter in a short browser window, such as a 400 px tall split-screen viewport, and use the canvas. The toolbars, palette, and fixed 320 px stage consume more than the available height, leaving the log at zero height because it has no minimum. Scrolling the chapter can reveal the stage but cannot reveal the log contents. The log should remain reachable by scrolling.
- evidence: read
- severity: medium
- size: line
- cause: scroll pane has no minimum height beside nonshrinking content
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

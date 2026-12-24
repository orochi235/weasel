## Escape can turn a canceled stencil drag into an insertion
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:102 (StencilPalette)
- scenario: Press a stencil, drag past slop, return over the same row, press Escape while holding the mouse button, then release over the row. The carry cancels and releases capture, but the browser can still deliver a click to that row. The row ingests the stencil at the view center even though the user canceled the drag.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: release-click suppression runs only on normal carry completion
- confidence: likely

## Long object names hide the page in the Boxes list
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:176 (.stoat-list-row)
- scenario: Narrow the sidebar to 200 px and open Boxes. A row with a long edited label, or a group whose name joins several labels, gives the name span a minimum width equal to its unbroken text because the kit row uses nowrap. The page span is pushed beyond the clipped label cell and disappears. The object name should truncate with the page still visible.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: automatic minimum width of the name flex item
- confidence: sure

## A narrow guide viewport pushes the sidebar out of the app
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:61 (.stoat-body)
- scenario: Open Stoat in a 768 px viewport with the default 260 px sidebar. The 560 px nonshrinking stage and the nonshrinking sidebar already require at least 820 px before padding and the seam. The body provides neither a responsive layout nor its own horizontal scroll, so the sidebar extends beyond the app's right edge.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fixed-width children in a single flex row
- confidence: sure

## Page captions remain visible over the pasteboard after the page leaves the view
- where: apps/guide-stoat/src/steps/30-kit/PageCaption.tsx:10 (PageCaption)
- scenario: Pan a page left until its right edge leaves the canvas, after zooming out so the paper is narrower than its caption plus the caption's inset. The caption still extends into the viewport and appears over the pasteboard. It should be clipped to the projected paper bounds so it disappears with its page.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.css
- size: function
- cause: caption is clipped only to the stage
- confidence: sure

## The supported minimum panel width clips the overview
- where: apps/guide-stoat/src/steps/30-kit/Panels.tsx:38 (Panels)
- scenario: Drag the seam to its 200 px minimum. The overview is a fixed 240 px canvas even before the sidebar panel's insets. The sidebar gains horizontal overflow, requiring sideways scrolling to see the full overview and interfering with the other panels. The minimum width and the overview size should agree.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/prefs.ts, apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: independent minimum sidebar width and fixed overview width
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/ActionButton.tsx
apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx
apps/guide-stoat/src/steps/30-kit/CommandDialogs.tsx
apps/guide-stoat/src/steps/30-kit/DispatchLog.tsx
apps/guide-stoat/src/steps/30-kit/GridField.tsx
apps/guide-stoat/src/steps/30-kit/HistoryPanel.tsx
apps/guide-stoat/src/steps/30-kit/PageCaption.tsx
apps/guide-stoat/src/steps/30-kit/Panels.tsx
apps/guide-stoat/src/steps/30-kit/Preferences.tsx
apps/guide-stoat/src/steps/30-kit/SelectionList.tsx
apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
apps/guide-stoat/src/steps/30-kit/Stoat.css

<!-- done: 5 findings, files read: 12 -->

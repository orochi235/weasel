## Escape can turn a canceled stencil drag into an insertion
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:102 (press)
- scenario: Drag a stencil past the threshold, return over its row, press Escape while still holding the mouse button, then release over the row. Cancellation clears the ghost but leaves the row's click handler armed. With the down and up on the row, the browser can synthesize a click that inserts a stencil at the center of the canvas. Canceling should leave the document untouched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation fails to suppress the originating press's click
- confidence: likely

## Ending one stencil carry erases the ghost of a different carry
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:86 (press)
- scenario: On a touchscreen, drag a stencil with one finger, hold it over the canvas, then tap another stencil with a second finger. Both presses start sessions because the primary-button check accepts touch without checking pointer identity. Ending the second press unconditionally clears the first finger's ghost even though its carry can still drop. The active drag's ghost should remain visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-pointer carry sessions share one unowned ghost
- confidence: sure

## Stencil arrow navigation runs backward in a right-to-left layout
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:18 (KEYS)
- scenario: Give the guide a right-to-left direction and focus Step, the middle stencil. The flex strip places Risk to its left, but Left moves focus to Note at its right because the horizontal row-key shape omits the direction. Left and Right should follow the visible strip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: roving navigation defaults to left-to-right
- confidence: sure

## Long box and group names push the page name out of the row
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:176 (.stoat-list-row)
- scenario: Group several boxes with ordinary names or give a box a long label, then open Boxes at the default sidebar width. The nowrap name has an automatic minimum width, so it pushes the page name beyond the ItemList label's clipped area. The row should constrain the name so the page remains visible.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flex name keeps its intrinsic minimum width
- confidence: sure

## The resize seam moves opposite the pointer in right-to-left layout
- where: apps/guide-stoat/src/steps/30-kit/Panels.tsx:40 (Panels)
- scenario: In a right-to-left guide, the flex row puts the sidebar to the left of its seam. Drag the seam right from the default width. The hardcoded invert makes the sidebar narrower, so its seam moves left. Rightward movement should widen the sidebar on that side of the seam. The arrow keys have the same reversed effect.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize direction assumes sidebar is physically on the right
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

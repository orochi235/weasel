## Dispatch log switches to the active canvas and keeps the previous canvas’s rows
- where: apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx:73 (DispatchLog)
- scenario: Run a shortcut on the main canvas, then activate the overview. The root dep lookup follows the active canvas, so the panel stops listening to the main trace and appends overview records to the main canvas’s rows without any source label. The main-canvas log should remain bound to the main trace, or identify and reset its source when following focus.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.tsx
- size: function
- cause: active-scope lookup paired with source-independent record state
- confidence: sure

## A long box name pushes its page name out of the row
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:187 (.stoat-list-row)
- scenario: Draw a box with a descriptive label long enough to fill the sidebar, or group several boxes and open the Boxes tab. The inherited nowrap style and flex children’s automatic minimum widths push the page name past the ItemList label’s clipped edge. The row should preserve room for its page name and truncate the box or group name within the space left.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/SelectionList.tsx
- size: line
- cause: unshrinkable row text inside clipped label
- confidence: sure

## Ending one stencil carry hides the ghost of another active carry
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:84 (press)
- scenario: On a touchscreen, drag one stencil, then press and release a different stencil with a second finger while keeping the first finger still. Both pointer sessions are accepted, and the second session’s done callback clears the first session’s ghost. The first carry can still drop, but loses its feedback until moved again. Ending a session should only clear its own feedback, or the palette should accept one carry at a time.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
- size: function
- cause: multiple live carries share one unowned ghost
- confidence: sure

## Grid field documentation promises CSS units the field cannot parse
- where: apps/guide-stoat/src/steps/31-themes/GridField.tsx:4 (SPACING_DISPLAY)
- scenario: A reader following the documented support for any CSS length unit enters 2rem. The accepted table only contains absolute units, so the field discards the edit. The documentation should describe support for absolute lengths.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/GridField.tsx
- size: line
- cause: documented unit set exceeds parser configuration
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/ActionButton.tsx
apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
apps/guide-stoat/src/steps/31-themes/CommandDialogs.tsx
apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx
apps/guide-stoat/src/steps/31-themes/GridField.tsx
apps/guide-stoat/src/steps/31-themes/HistoryPanel.tsx
apps/guide-stoat/src/steps/31-themes/PageCaption.tsx
apps/guide-stoat/src/steps/31-themes/Panels.tsx
apps/guide-stoat/src/steps/31-themes/Preferences.tsx
apps/guide-stoat/src/steps/31-themes/SelectionList.tsx
apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
apps/guide-stoat/src/steps/31-themes/Stoat.css

<!-- done: 4 findings, files read: 12 -->

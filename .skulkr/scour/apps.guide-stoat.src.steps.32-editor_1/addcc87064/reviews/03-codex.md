## Grid spacing rejects relative CSS units advertised by the source example
- where: apps/guide-stoat/src/steps/32-editor/GridField.tsx:7 (SPACING_DISPLAY)
- scenario: Type 2rem or 2em and press Enter. The field drops the text even though its documentation says it accepts any CSS length unit. The accepted syntax documented for the field should match the absolute lengths it can convert to world units.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation describes a broader unit set than CSS_LENGTH_UNITS
- confidence: sure

## Cancelling a stencil drag can still insert the stencil on release
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:100 (StencilPalette)
- scenario: Drag a stencil past the threshold, return the pointer to its original cell, press Escape, then release over that cell. The carry cancels and clears the ghost, but the same-cell click can still reach the unconditional insertion handler. Cancelling should leave the document unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression is armed only on successful pointer-session teardown by release
- confidence: likely

## A second touch can hide the ghost of a stencil that is still being dragged
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:83 (StencilPalette)
- scenario: Drag a stencil with one finger, then tap a second stencil with another finger while holding the first still. Both presses pass isPrimaryPress and open sessions for separate pointer IDs. Ending the tap clears the first drag's ghost even though that carry can still drop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: several carries share a single ghost and every carry clears it
- confidence: sure

## A long box or group name pushes its page name out of the Boxes row
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:180 (.stoat-list-row)
- scenario: Group several boxes or give a box a long label, then open Boxes with the sidebar at its default width. The inherited nowrap and the name flex item's automatic minimum width push the page name beyond the ItemList label's overflow clip. The row should keep the page indicator visible while truncating the long name.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: box name flex item cannot shrink below its text width
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/ActionButton.tsx
apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx
apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx
apps/guide-stoat/src/steps/32-editor/GridField.tsx
apps/guide-stoat/src/steps/32-editor/HistoryPanel.tsx
apps/guide-stoat/src/steps/32-editor/Panels.tsx
apps/guide-stoat/src/steps/32-editor/SelectionList.tsx
apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
apps/guide-stoat/src/steps/32-editor/Stoat.css

<!-- done: 4 findings, files read: 10 -->

## Escape-cancelled stencil drags can still insert a box
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:100 (StencilPalette)
- scenario: Drag a stencil past the threshold, press Escape with the mouse still held, and release over the originating stencil. Cancellation clears the ghost and ends the pointer session. The browser can still deliver a click to the source when the button is released, and the unconditional onClick inserts the stencil at the main canvas's center. Cancelling the drag should leave the scene unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation drops the press state before the release click
- confidence: likely

## Drawing inside an entered group inserts the box outside it
- where: apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter a group on a page, switch to Box, and draw inside that group. The insert action reads the entered group to scope snapping, but the custom commit selects its parent from the press point alone. The box becomes a sibling of the group on the page and does not move with the group. The stock insert dep checks the entered container and its drop policy before falling back to the page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom commit omits insertInto and canDropInto from site resolution
- confidence: sure

## Switching canvases mixes dispatch records from different traces
- where: apps/guide-stoat/src/steps/31-themes/DispatchLog.tsx:79 (DispatchLog)
- scenario: Dispatch a bound input on the main canvas, then activate the overview and dispatch another. The root registry follows the active scope, so the effect subscribes to the overview trace, but rows still include the main canvas's input. Switching back also skips any newer records already present in the main trace because each subscription starts at the current tail. The displayed records should reflect the trace being inspected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: records are shared across trace instances while the cursor is reset
- confidence: sure

## Long box names push the page label out of the Boxes row
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:187 (.stoat-list-row)
- scenario: Edit a box label to a long phrase and open Boxes at the default sidebar width. The inherited nowrap and the inner flex items' automatic minimum widths let the box name push the page label beyond ItemList's clipped label cell. The outer ellipsis does not truncate the nested flex item. The name should give up space so the row still identifies its page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the nested name has no shrinkable width or truncation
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

## Long box and group names push the page name out of the Boxes row
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:176 (.stoat-list-row)
- scenario: Rename a box to a long phrase, or group several named boxes, then open Boxes at the default sidebar width. The name's flex item inherits nowrap and holds its intrinsic minimum width, pushing the page name beyond ItemList's clipped label. The row should keep its page name visible and truncate the node name within the remaining width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flex children retain their automatic minimum widths inside the clipped label
- confidence: sure

## Escape can cancel a carry and still insert its stencil
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:102 (StencilPalette)
- scenario: Press a stencil with the mouse, move past the drag threshold, return over the same stencil, press Escape while holding the button, then release there. Cancellation clears the ghost and releases capture. The down and up still resolve to the same row, whose click inserts a box. A cancelled carry should leave the scene unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation clears only the ghost and click suppression runs only on successful pointer-session end
- confidence: likely

## Drawing a box in an entered group inserts it outside the group
- where: apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:31 (BoxInsert)
- scenario: Double-click a Stoat group with Select to enter it, then switch to Box and draw on its page. The insert action reads the canvas's entered group through insertInto when choosing the live parent, but BoxInsert commits under the page. Moving the group afterward leaves the new box behind. The commit should use the admitted group and store the box in its frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert site omits insertInto and canDropInto
- confidence: sure

## Ending one stencil carry erases the ghost of another
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:87 (StencilPalette)
- scenario: On a touchscreen, drag Note with one finger and Step with another. Both pointer presses pass isPrimaryPress and each starts its own session. Move Step last and lift Note while holding Step still. Note's completion clears Step's ghost even though Step remains in flight and can still drop. The remaining carry should retain its feedback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent pointer sessions write and clear one unowned ghost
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

<!-- done: 4 findings, files read: 12 -->

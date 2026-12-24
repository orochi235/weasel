## Grid spacing rejects relative CSS units advertised by the example
- where: apps/guide-stoat/src/steps/32-editor/GridField.tsx:7 (GridField)
- scenario: Enter `2em` after following the example's promise that a length in any CSS unit is accepted → the edit is discarded because CSS_LENGTH_UNITS only lists absolute units. The example should describe the actual accepted units.
- evidence: read
- severity: low
- size: line
- cause: documentation overstates the unit table
- confidence: sure

## Dispatch log skips the first record from a newly active canvas
- where: apps/guide-stoat/src/steps/32-editor/DispatchLog.tsx:79 (DispatchLog)
- scenario: With the main canvas active, press an actionable binding in the overview to activate its scope → dispatch uses the overview's trace, but the log switches subscriptions in a React effect and seeds the cursor after the new trace's existing records. A record written by that activating input before the effect is skipped instead of appearing under the overview's input.
- evidence: read
- severity: medium
- size: function
- cause: cursor seeded at subscription time
- confidence: likely

## A long box name pushes its page name out of the row
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:180 (.stoat-list-row)
- scenario: Edit a box label to a long name, or group several boxes with ordinary labels, then open the Boxes tab at the default sidebar width → the name span's automatic minimum width pushes the page span past ItemList's clipping edge. The page should stay visible with the box or group name truncated to the available space.
- evidence: read
- severity: medium
- size: line
- cause: flex children retain intrinsic minimum widths
- confidence: sure

## Escape can turn a canceled stencil drag into a click insertion
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:100 (StencilPalette)
- scenario: Press a stencil, drag past the threshold, press Escape while holding the button, move back over the same stencil and release → cancel tears down the carry and clears the ghost but does not guard against the subsequent click on the source row. The click handler inserts the stencil even though the drag was canceled.
- evidence: read
- severity: medium
- size: function
- cause: click suppression only runs on successful pointer release
- confidence: likely

## Ending one stencil press hides another pointer's live ghost
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:86 (StencilPalette)
- scenario: On a touch device drag one stencil with one finger, then tap another stencil with a second finger while the first finger is stationary → both presses are accepted, and completing the second clears the single ghost while the first carry remains active. The first ghost should stay visible until its own drag moves or ends.
- evidence: read
- severity: low
- size: function
- cause: independent pointer sessions share one unowned ghost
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

<!-- done: 5 findings, files read: 10 -->

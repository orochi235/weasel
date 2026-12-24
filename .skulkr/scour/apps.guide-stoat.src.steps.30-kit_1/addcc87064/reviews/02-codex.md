## Grid spacing documentation promises unsupported CSS units
- where: apps/guide-stoat/src/steps/30-kit/GridField.tsx:4 (GridField)
- scenario: A reader enters `2rem` based on the claim that any CSS length unit is accepted. The field rejects the entry because its table contains only absolute units. The documentation should describe the supported absolute units.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absolute unit table described as all CSS units
- confidence: sure

## The dispatch log skips the newly active canvas's buffered records
- where: apps/guide-stoat/src/steps/30-kit/DispatchLog.tsx:79 (DispatchLog)
- scenario: Use the main canvas, then click a box in the overview. Each canvas has its own trace, and the root registry follows the active canvas. The log attaches to the new trace in an effect and starts at its current cursor, so a matching dispatch already recorded by that trace during the switch is skipped. The log should include the dispatch that switched canvases.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cursor initialized after the dispatch that can activate a scope
- confidence: likely

## Escape can turn a canceled stencil drag into an insertion
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:102 (StencilPalette)
- scenario: Drag a stencil across the threshold, press Escape while keeping the mouse button down, then move back over the original cell and release. Escape cancels the pointer session and clears the ghost, but the same-cell release can still generate a click. The cell inserts a stencil even though the gesture was canceled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancel clears the ghost without guarding click activation
- confidence: sure

## Ending one touch carry clears another carry's ghost
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:86 (StencilPalette)
- scenario: Drag Note with one finger and tap Step with a second finger. Both touch pointerdowns pass the primary-button check. Lifting the second finger calls its cleanup and clears the ghost for the first finger until that finger moves again. The still-active drag should retain its ghost.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-pointer sessions share unconditional ghost cleanup
- confidence: sure

## Narrowing the sidebar clips the overview canvas
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:68 (.stoat-side)
- scenario: Drag the panel seam to its supported minimum of 200 px. The overview canvas stays 240 px wide, even before panel padding, so the sidebar shows only part of it and requires horizontal scrolling to reach the rest. The overview should fit the supported sidebar widths.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx, apps/guide-stoat/src/steps/30-kit/prefs.ts
- size: function
- cause: sidebar minimum permits less than the fixed overview width
- confidence: sure

## An unbroken box label pushes its page name out of view
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:176 (.stoat-list-row)
- scenario: Edit a box label to a long ticket URL or identifier and open Boxes in the default-width sidebar. The label span has its intrinsic minimum width and no emergency wrapping, so the page-name span is pushed past the panel edge. The row should keep its page name readable with an ordinary long label.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flex label retains its min-content width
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

<!-- done: 6 findings, files read: 12 -->

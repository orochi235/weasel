## Long box and group names hide their page names
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:187 (.stoat-list-row)
- scenario: Narrow the sidebar and group several boxes, or give a box a long label. The name's flex item keeps its intrinsic width under ItemList's nowrap rule, pushing the page name into the clipped portion of the label. The row should truncate the item name while keeping the page visible.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.css
- size: line
- cause: flex child minimum width under inherited nowrap
- confidence: sure

## Concurrent stencil carries overwrite and clear each other's ghost
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:84 (StencilPalette)
- scenario: On a touchscreen, press and drag two stencil rows with two fingers. Both pointer sessions can deliver drops, but their moves overwrite the same ghost and releasing either removes it while the other carry is still active. Either limit the palette to one carry or keep each accepted carry's feedback through its own release.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
- size: function
- cause: pointer-specific sessions share unowned ghost state
- confidence: sure

## Drawing inside an entered group inserts the box outside the group
- where: apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx:31 (BoxInsert)
- scenario: Group boxes, enter the group, and draw a new box in it. The insert action resolves the entered group for placement and snapping, but the custom commit supplies only a point to insertSite. It adds the box as a page child instead of making it a member of the entered group.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
- size: function
- cause: custom commit omits insertInto and canDropInto
- confidence: sure

## Escape can turn a canceled stencil carry into a click insertion
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:100 (StencilPalette)
- scenario: Drag beyond the threshold, move back onto the original stencil row, press Escape while holding the pointer down, then release on the row. The cancellation clears the ghost and ends the session without suppressing the click for that press. A browser-generated click on the row invokes add and places a box even though the carry was canceled.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
- size: function
- cause: click suppression only runs on normal carry completion
- confidence: likely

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

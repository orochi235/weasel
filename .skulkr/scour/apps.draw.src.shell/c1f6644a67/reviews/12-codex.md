## Cancelling the active paint editor leaves its preview applied
- where: apps/draw/src/ActiveSwatches.tsx:36 (ActiveSwatches)
- scenario: Select a shape, open the fill paint editor, change the hue, and press Escape. The swatch emits cancellation, but the active fill keeps the preview color and the scene edit receives neither cancel nor commit. Both the active fill and the selected shape should return to their starting paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing cancellation handler and starting-paint snapshot
- confidence: sure

## Selecting Background leaves the previously picked measurement active
- where: apps/draw/src/LayersPanel.tsx:103 (LayersContent)
- scenario: Show annotations, select a measurement in Layers, then click Background. The row selection switches to Background but the measurement remains picked in the workspace because only the scene selection is cleared. The previous measurement pick should clear as it does when selecting a regular layer row.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Background selection bypasses annotation selection cleanup
- confidence: sure

## A measurement row opens commands for an unrelated selection
- where: apps/draw/src/LayersPanel.tsx:114 (onRowContextMenu)
- scenario: Select a rectangle, show annotations, then right-click a measurement row. Picking an annotation preserves the rectangle selection, so the generic layer-row selection menu offers actions such as Cut for the rectangle. Invoking Cut from the measurement row removes the rectangle. A measurement row should only offer commands that target the measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared context menu assumes row selection changes the scene selection
- confidence: sure

## Command bar stories cannot open surface context menus
- where: apps/draw/src/CommandBar.stories.tsx:67 (withActions)
- scenario: Open either story and right-click a movable command strip such as the history strip. The asset requests its surface switch menu, but the decorator mounts only action and dep providers, so there is no menu host and the browser opens its own context menu.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story decorator omits the menu host
- confidence: sure

## Files read

apps/draw/src/ActiveSwatches.tsx
apps/draw/src/App.tsx
apps/draw/src/CommandBar.stories.tsx
apps/draw/src/CommandBar.tsx
apps/draw/src/Editor.tsx
apps/draw/src/EditorStatusBar.tsx
apps/draw/src/LayersPanel.tsx
apps/draw/src/LoupeProvider.tsx
apps/draw/src/NoticesPublisher.tsx
apps/draw/src/RightSidebar.tsx
apps/draw/src/Toolbar.tsx

<!-- done: 4 findings, files read: 11 -->

## Selecting Background leaves the measurement picked on the canvas
- where: apps/draw/src/LayersPanel.tsx:105 (LayersContent)
- scenario: Enable Show annotations, pick a measurement row, then click Background. The list highlights only Background and shows Document properties, but the canvas still has the measurement picked. An exclusive Background selection should also clear the annotation pick.
- evidence: read
- severity: medium
- fix: apps/draw/src/LayersPanel.tsx
- size: line
- cause: Background bypasses the annotation-aware selection handler
- confidence: sure

## Canceling a swatch edit leaves its scene action open
- where: apps/draw/src/ActiveSwatches.tsx:36 (ActiveSwatches)
- scenario: Select a shape with an existing fill, select a different active fill if they already differ, then preview a color in the fill chip and cancel the picker. The swatch sends the starting chip color through onInput followed by onCancel. The shell updates the action with the chip color and ignores onCancel, so the action remains open and can commit on unmount. The picker cancel should end the action and restore the selection's original paint, which can differ from the chip's paint.
- evidence: read
- severity: medium
- fix: apps/draw/src/ActiveSwatches.tsx
- size: line
- cause: swatch cancellation is not wired to the ongoing action
- confidence: sure

## A measurement row opens editing commands for a previously selected shape
- where: apps/draw/src/LayersPanel.tsx:114 (LayersContent.onRowContextMenu)
- scenario: Select a rectangle, show annotations, and right-click an unpicked measurement row. Selecting the measurement leaves the rectangle in the content selection, then the handler opens draw.layerRow, which uses the SELECTION menu. A command such as Delete acts on the rectangle even though the menu was opened on the measurement.
- evidence: read
- severity: medium
- fix: apps/draw/src/LayersPanel.tsx, apps/draw/src/menus.ts
- size: function
- cause: annotation row menu uses the content selection
- confidence: sure

## Single-page exports stay disabled in the CommandBar story after creating a page
- where: apps/draw/src/CommandBar.stories.tsx:56 (Actions)
- scenario: In the EmptyDocument story, invoke New and then try a single-page export. New creates a page in the story scene, but the command target still supplies page: null, so the export resolves to zero pages even after a re-render.
- evidence: read
- severity: low
- fix: apps/draw/src/CommandBar.stories.tsx
- size: function
- cause: static current page on a mutable document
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

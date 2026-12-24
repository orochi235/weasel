## Selecting Background leaves a measurement picked
- where: apps/draw/src/LayersPanel.tsx:102 (LayersContent)
- scenario: Enable Show annotations, pick a measurement in Layers, then click Background. Background becomes the sole highlighted row and opens document properties, but the measurement remains picked and can still appear picked in the workspace. Selecting Background should clear the measurement pick along with the scene selection, as selecting an ordinary content row does.
- evidence: read
- severity: medium
- fix: apps/draw/src/LayersPanel.tsx
- size: line
- cause: Background bypasses the base selection handler and clears only the scene selection
- confidence: sure

## Measurement row menu can delete a different object
- where: apps/draw/src/LayersPanel.tsx:114 (LayersContent)
- scenario: Select a rectangle on the canvas, enable Show annotations, and right-click a measurement row. The base selection handler picks the measurement while preserving the rectangle selection. The row opens the regular selection menu, where Delete acts on the rectangle. An annotation row should offer commands for that annotation or suppress the selection menu.
- evidence: read
- severity: medium
- fix: apps/draw/src/LayersPanel.tsx
- size: function
- cause: annotation picks and scene selection have different targets but share a row menu
- confidence: sure

## Command bar stories share a mutable document
- where: apps/draw/src/CommandBar.stories.tsx:63 (Actions)
- scenario: Run New with A4 in WithSelection, then switch to EmptyDocument and run Save. Both stories pass the same module-level scene to the real file commands, so Save exports the A4 document created in the other story. Each story mount should start with its own document.
- evidence: read
- severity: low
- fix: apps/draw/src/CommandBar.stories.tsx
- size: line
- cause: a mutable scene is shared across story mounts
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

<!-- done: 3 findings, files read: 11 -->

## Selecting Background leaves the measurement selected
- where: apps/draw/src/LayersPanel.tsx:103 (LayersContent)
- scenario: Enable Show annotations, click a measurement row, then click Background. The Background branch clears only the node selection and masks the measurement row's selected state. The measurement stays picked on the canvas, and picking the same measurement there again cannot replace Background as the selected row. Selecting Background should also clear the measurement pick.
- evidence: read
- severity: medium
- size: line
- cause: Background selection bypasses annotation deselection
- confidence: sure

## File commands share a mutable document across CommandBar stories
- where: apps/draw/src/CommandBar.stories.tsx:63 (Actions)
- scenario: Open or import a drawing in one CommandBar story, then switch to the other and click Save. The second story saves the first story's document because both File command registries target the same module-level scene. Each story mount should start with its own document.
- evidence: read
- severity: low
- size: line
- cause: module-level scene shared by decorators
- confidence: sure

## Canceling a swatch gesture leaves a paint action open
- where: apps/draw/src/ActiveSwatches.tsx:36 (ActiveSwatches)
- scenario: Select a red shape while the active fill swatch is blue. Start a fill opacity drag and lose pointer capture. The paint control sends the starting blue paint through onInput and then emits onCancel. Without an onCancel handler, the shape previews blue and the action can commit that blue when the Tools sidebar unmounts. Canceling should discard the preview and keep the shape red.
- evidence: read
- severity: medium
- size: line
- cause: paint control cancellation is unhandled
- confidence: sure

## A measurement row opens editing commands for unrelated shapes
- where: apps/draw/src/LayersPanel.tsx:114 (LayersContent)
- scenario: Select a shape, enable Show annotations, and right-click a measurement row. The delegated selection handler picks the measurement while preserving the shape selection, then the row opens the ordinary selection menu. An enabled command such as Cut acts on the previously selected shape even though the menu was opened on the measurement. Measurement rows should suppress that menu or offer actions scoped to the measurement.
- evidence: read
- severity: medium
- size: function
- cause: shared context menu assumes picking a row replaces content selection
- confidence: sure

## Simplify and Fillet open empty popovers in the CommandBar stories
- where: apps/draw/src/CommandBar.stories.tsx:68 (withActions)
- scenario: Open either CommandBar story with default surfaces and click Simplify or Fillet. The story renders the triggers but never provides SurfaceHostContext, so both popover bodies return null. The story should supply the state those controls need or omit their triggers.
- evidence: read
- severity: low
- size: function
- cause: story omits the editor surface host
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

<!-- done: 5 findings, files read: 11 -->

## A range-axis XY chart shows an empty Category column
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:37 (PlotTableView)
- scenario: In the XY chart story, switch X axis to range. The schema marks Category inapplicable for every row, but the panel still renders its header and reserves a blank cell in every row. The table should show the applicable series columns without the obsolete Category column.
- evidence: read
- severity: low
- fix: packages/plot/src/xychart/schema.ts
- size: line
- cause: applicability is evaluated only after the grid column is created
- confidence: sure

## An interrupted render can attach an open row to the wrong section
- where: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:29 (useRowIds)
- scenario: Open a Gantt section and move a different section while a host transition renders the edited chart and then suspends in a later sibling. The uncommitted panel render consumes the pending shift and replaces the shared ref's IDs. If an urgent update renders the old chart before the transition retries, the old chart now shows the shifted IDs and the expandable detail can belong to another section. The old chart should retain its committed IDs until the edited chart commits.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: render mutates committed IDs and consumes pending edits through a shared ref
- confidence: likely

## Add row silently does nothing after the last series is removed from a range-axis chart
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:106 (PlotTableView)
- scenario: In the XY chart story, switch the X axis to range and remove both series. The Data table still offers Add row. Clicking it produces a new chart object but leaves the row count at zero because the range stores no category labels and there are no series to store a value. The panel should make the prerequisite clear or create a row that persists.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/schema.ts, packages/plot/src/xychart/structure.ts
- size: function
- cause: insert availability does not reflect whether the chart can represent a row
- confidence: sure

## A node on a locked content layer still offers rename and drag
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:170 (useSceneLayerList)
- scenario: Open a scene with a locked content layer and a node on it that has no own lock flag. The layer has no list row, and its node is emitted as unlocked. LayerList permits dragging or renaming it, but scene.reorder or scene.update refuses the operation. The controls should reflect the effective layer lock.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: row locks omit the content layer's lock
- confidence: sure

## Annotation children under content groups bypass the annotation visibility option
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:167 (useSceneLayerList)
- scenario: A group on the main layer contains a child tagged to the higher annotation layer. Scene.add allows this parent and layer combination. The root filter admits the group and build recurses into every child, so the annotation appears even with annotations omitted. With annotations enabled it remains under the content group without the annotation marking or remove control. The annotation setting should apply at every depth.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: annotation classification only partitions roots
- confidence: sure

## The character bar reports zero baseline shift across superscript and subscript
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:119 (scriptPreset)
- scenario: Apply superscript to one character and subscript to another, then select both in WeaselDraw. The range's script is MIXED and neither run authors baselineShift. The preset lookup treats the mixed script as absent, and Shift shows its default 0% even though one glyph rises and the other falls. Shift should report the differing rendered shifts.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/effectiveRangeStyle.ts, packages/text/src/runs/inheritedStyle.ts
- size: function
- cause: mixed scripts are treated as having no effective baseline shift
- confidence: sure

## Character decoration controls offer to clear inherited decorations but cannot
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:88 (characterPatch)
- scenario: Enable underline for a text node, edit its text and select a word. The character bar shows Underline enabled. Clicking it submits underline false, but run decorations are additive over node decorations, so the word remains underlined and the toggle stays enabled. The control should communicate that the inherited decoration cannot be removed at range level or provide a working range override.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/effectiveRangeStyle.ts, packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts
- size: design
- cause: the range toggle writes false for a decoration inherited additively
- confidence: sure

## Moving a bounds-gradient handle on a horizontal line changes its stored units
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:150 (paintSpace)
- scenario: Give a horizontal line with a zero-height pose a bounds gradient on its stroke. The overlay resolves the gradient into local coordinates and accepts a handle move. paintToBoundsUnits returns the local paint unchanged for a zero-height box, which the overlay commits. The gradient is now stored in local units and no longer follows the same bounds-relative resize behavior. The edit should preserve bounds units or refuse the move when conversion is unavailable.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the overlay assumes bounds conversion always succeeds
- confidence: sure

## The layer list can show an overlapping back-layer node above the front-layer node
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:158 (useSceneLayerList)
- scenario: Place overlapping root shapes on a lower and upper content layer, then move the lower-layer shape to the end of scene.roots through the list. It now appears first in the list, but the renderer still draws the upper-layer shape on top because the render walk is layer-major. The list promises front-to-back order and should reflect that layer precedence.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: the list reverses sibling order without considering render-layer order
- confidence: sure

## Replacing a chart can commit the old chart's draft title onto the replacement
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:54 (PlotDataPanel)
- scenario: Type a title without settling it, then have the controlled host replace the pie with a Gantt chart in the same panel, for example on a keyboard command during editing. Both schemas use the title key, so React keeps the same text draft. The replacement shows the draft, and Enter or blur sends it to the replacement chart's setter. A draft started on the pie should not modify the Gantt chart.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: field identity survives replacement by a different chart kind
- confidence: sure

## Files read

packages/ui-canvas/src/components/LastOperationPanel/LastOperationPanel.module.css
packages/ui-canvas/src/components/LastOperationPanel/LastOperationPanel.stories.tsx
packages/ui-canvas/src/components/LastOperationPanel/LastOperationPanel.tsx
packages/ui-canvas/src/components/LastOperationPanel/index.ts
packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.module.css
packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.stories.tsx
packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx
packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx
packages/ui-canvas/src/components/PlotDataPanel/editAt.ts
packages/ui-canvas/src/components/PlotDataPanel/index.ts
packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts
packages/ui-canvas/src/components/PlotDataPanel/valueControl.ts
packages/ui-canvas/src/components/Rulers/Rulers.module.css
packages/ui-canvas/src/components/Rulers/Rulers.stories.module.css
packages/ui-canvas/src/components/Rulers/Rulers.stories.tsx
packages/ui-canvas/src/components/Rulers/Rulers.tsx
packages/ui-canvas/src/components/Rulers/index.ts
packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx
packages/ui-canvas/src/components/SceneGradientHandles/index.ts
packages/ui-canvas/src/components/SceneLayerList/index.ts
packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts
packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.stories.tsx
packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx
packages/ui-canvas/src/components/inspector/AnchorFields/index.ts
packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.stories.tsx
packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx

<!-- done: 10 findings, files read: 26 -->

## Failed chart edits reappear after returning to the same chart snapshot
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:25 (PlotDataPanel)
- scenario: Set Y from equal to Y to, switch to another chart, then select the original unchanged chart held by the host. The original error returns because the failed snapshot is still in state, although switching charts is supposed to drop it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: error masked by identity without being cleared
- confidence: sure

## A rejected grid cell edit can put its error out of sight
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:36 (PlotTableView)
- scenario: In a Git graph with enough commands to scroll, change a lower commit's ID to an existing commit ID. The setter throws, but the edit supplies no cell identity and the message appears in the chart field list above all tables. The offending input has no invalid state and the message can be outside the scrolled viewport.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx
- size: design
- cause: cell location omitted from edit error state
- confidence: sure

## Moving a Gantt task to another section transfers its row identity to the next task
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:36 (PlotTableView)
- scenario: In a section with tasks A and B, use A's Section picker to transfer it to another section. The source table becomes one row and keeps A's grid identity for B, so focus associated with A's old control now points to B and B's old row is unmounted. Removing A with the row button preserves B's row identity.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts, packages/plot/src/gantt/schema.ts
- size: design
- cause: a structural edit through a column bypasses row tracking
- confidence: likely

## Gradient drags change world-anchored paint into node-relative paint
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:89 (TargetGradientHandles)
- scenario: Edit a gradient with units 'world', drag an endpoint, then move the painted node. The drag writes a bounds gradient and the gradient now moves with the node. The endpoint edit should preserve the world anchor or the overlay should decline to edit this coordinate space.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unconditional conversion to bounds units on write
- confidence: sure

## One visibility or lock solo gesture can require several undos
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:60 (commitToggle)
- scenario: With a visible annotation layer and two visible content rows, Alt-click one content row's visibility toggle. The annotation layer is hidden via a scene call that records its own history entry and the other content row is hidden in a separate batch. One undo restores only part of the gesture even though the hook promises one undo step.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: layer setters record history outside the node batch
- confidence: sure

## A mixed-parent drag changes the relative order of dragged rows
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:216 (useSceneLayerList)
- scenario: With root A above group G in the list, expand G, select A and G's child B, and drop them together at a root gap. B joins the roots at the front of paint order and moveToIndex preserves that intermediate sibling order, so B now appears above A. The move should keep A above B within the dragged block.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: order of resident and joining nodes follows intermediate sibling order
- confidence: likely

## The anchor story shows stale polar values after Cartesian edits
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.stories.tsx:24 (Stand)
- scenario: In OneAnchor, change In X from 80 to 60, then switch Handles to Angle / length. The displayed length stays 22.36 instead of increasing to about 41.23. Editing the length and switching back similarly leaves the displayed Cartesian position unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: redundant coordinate representations are stored and edited independently
- confidence: sure

## The left ruler can display readings under the wrong unit label
- where: packages/ui-canvas/src/components/Rulers/Rulers.tsx:60 (Rulers)
- scenario: Give an imperial ruler a stretched view with scale.x = 10 and scale.y = 200. The ruler model chooses tick units independently for the axes, giving feet on top and inches on the left for those scales. The only unit badge shows feet, so the left ruler's bare numbers appear to be feet as well.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/Rulers/Rulers.module.css
- size: function
- cause: shared corner badge reads only the horizontal unit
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

<!-- done: 8 findings, files read: 25 -->

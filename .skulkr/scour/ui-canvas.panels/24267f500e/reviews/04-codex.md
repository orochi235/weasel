## The corner names the horizontal unit even when the vertical ruler uses another
- where: packages/ui-canvas/src/components/Rulers/Rulers.tsx:60 (Rulers)
- scenario: With an inches document scaled to 10 px per inch horizontally and 200 px per inch vertically, each axis independently chooses a unit. The shared corner says ft even though the vertical labels read in inches. Show the unit used by each axis when they differ.
- evidence: read
- severity: medium
- size: function
- cause: shared label uses only top.unit
- confidence: sure

## A failed chart edit reappears after navigating back to the same chart snapshot
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:26 (PlotDataPanel)
- scenario: Make an invalid edit, select a different chart, and reselect the original chart whose data object is still in the scene. The old error reappears even though the panel says a chart passed in from elsewhere drops the error.
- evidence: read
- severity: low
- size: function
- cause: identity check hides the error without clearing it
- confidence: sure

## Changing a handle in the anchor story leaves its other coordinate representation stale
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.stories.tsx:24 (Stand)
- scenario: In OneAnchor, set Out X from 130 to 100, then switch to Angle / length. The story still shows 18.43° and 31.62 even though the handle now points straight up and is 10 units long.
- evidence: read
- severity: low
- size: function
- cause: story stores Cartesian and polar values independently
- confidence: sure

## Unrelated popovers are treated as part of the character editor
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:41 (isCharacterChrome)
- scenario: Wire the predicate to useTextEdit as documented, then click a control inside an unrelated kit dialog while editing text. The dialog also sets data-weasel-overlay, so the predicate identifies the click as editor chrome and suppresses outside-click handling.
- evidence: read
- severity: medium
- size: design
- cause: generic overlay selector has no ownership check
- confidence: sure

## Undoing Show Only leaves annotation layers hidden
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:61 (commitToggle)
- scenario: With two visible content objects and a visible annotation layer, Alt-click one content object's visibility toggle, then undo. The other content object reappears, but the annotation layer stays hidden because its setter ran outside the history batch. The same split occurs for the lock column.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layerStack.ts
- size: design
- cause: layer toggles bypass the undoable batch
- confidence: sure

## The layer list accepts drops that violate the scene's layer ordering
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:194 (useSceneLayerList)
- scenario: Drag a shape on a lower content layer into a group on a higher content layer. Both are content, so canMove approves the drop. The default adapter calls Scene.move, which rejects the child below its parent's layer. The list should reject the target during the drag.
- evidence: read
- severity: medium
- size: function
- cause: drop eligibility checks annotation membership without checking scene layer order
- confidence: sure

## World-space gradients get handles in node-local coordinates
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:106 (TargetGradientHandles)
- scenario: Show handles for a world-space gradient such as a Lottie gradient on a translated node. paintToLocalUnits passes world-space points through, but the overlay projects them as node-local points, applying the node translation again. Dragging also writes a bounds-space paint, causing a world-fixed gradient to follow the node afterward.
- evidence: read
- severity: medium
- size: design
- cause: the handle path assumes the paint uses bounds or local units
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

<!-- done: 7 findings, files read: 25 -->

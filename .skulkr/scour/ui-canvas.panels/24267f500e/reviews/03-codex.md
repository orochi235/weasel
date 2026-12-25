## A failed plot edit resurfaces when undo restores the chart
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:26 (PlotDataPanel)
- scenario: Set an XY chart's Y minimum equal to its maximum to trigger a validation error, then undo an earlier scene edit and redo it with history restoring the same chart object. The validation error reappears even though no edit has been attempted since the chart changed. The panel promises to drop the error when another chart is passed in.
- evidence: read
- severity: low
- fix: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx
- size: function
- cause: chart identity hides the old error without clearing it
- confidence: sure

## Moving a Gantt task through the Section picker transfers its row identity to the next task
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:36 (PlotTableView)
- scenario: Open a Gantt section with tasks Design and Code, focus Design's Section picker, and use it to move Design to another section. The edit goes through the generic column setter even though it removes Design from the source table. The keyed row and its controls survive as Code, so focus can stay on the Section picker and the next keyboard edit can move Code. Code should retain its own row identity as it does when Design is removed with the Remove button.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts, packages/plot/src/gantt/schema.ts
- size: design
- cause: row identity tracking covers row buttons and drags but misses structural column edits
- confidence: sure

## One Alt-click in the layer list makes multiple history entries
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:62 (commitToggle)
- scenario: With annotations enabled, leave an annotation layer and two content nodes visible. Alt-click the eye for one content node. The annotation layer changes through the history-recording scene setter and the other content node changes in a separate batch. One Undo restores only the content changes. The hook promises one undo step for the whole Alt-click. The lock toggle uses the same path.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts
- size: function
- cause: annotation layer flags are applied outside the toggle batch
- confidence: sure

## The single-anchor story shows conflicting handle coordinates after an edit
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.stories.tsx:24 (Stand)
- scenario: In OneAnchor, change Out X from 130 to 160 and switch Handles to Angle / length. The displayed Out length is still 31.62 even though the handle is now about 60.83 units from the anchor. Editing a polar field and switching back similarly shows the old point.
- evidence: read
- severity: low
- fix: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.stories.tsx
- size: function
- cause: Cartesian and polar values are stored and edited independently
- confidence: sure

## Replacing the scene can carry a held gradient drag into a different document
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:61 (SceneGradientHandles)
- scenario: Start dragging a linear gradient handle, then replace the scene and actions provider with a second document whose selected node has the same ID and also has a linear gradient. The overlay key is unchanged. Its layout cleanup does not run because the ongoing action wrapper is stable across registry changes. The wrapper commits the old registry's open edit on the source change, and subsequent callbacks from the held drag can open a new edit on the replacement document. The drag should be canceled when its scene target changes.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx
- size: function
- cause: target identity omits the scene and action source
- confidence: likely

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

<!-- done: 5 findings, files read: 25 -->

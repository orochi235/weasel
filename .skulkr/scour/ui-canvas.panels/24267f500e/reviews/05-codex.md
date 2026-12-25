## A failed chart edit can reappear after switching charts and undoing
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:25 (PlotDataPanel)
- scenario: Trigger a schema validation error on chart A, then replace A with chart B through an external edit. The panel hides the error. Undo that external edit so the host passes the original A object back. The old error appears again without a new failed edit, although passing a different chart was supposed to drop it.
- evidence: read
- severity: low
- size: function
- cause: failure state survives changes of the data prop
- confidence: sure

## The corner can give the vertical ruler the wrong unit
- where: packages/ui-canvas/src/components/Rulers/Rulers.tsx:60 (Rulers)
- scenario: Use an inch document and a nonuniform view with 10 px/in horizontally and 200 px/in vertically, the two zoom levels illustrated individually in the ruler stories. The layout picks the step and unit per axis. The corner and root advertise only the horizontal unit, so vertical labels in inches read as feet.
- evidence: read
- severity: medium
- size: function
- cause: horizontal unit used as a shared legend
- confidence: sure

## Changing scenes with the same node ID can carry a gradient drag across documents
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:58 (SceneGradientHandles)
- scenario: Start dragging a linear fill handle, then switch a mounted editor to another loaded scene with the same node ID, fill slot, and gradient kind. The keyed child and its handle stay mounted. With separate action registries, the old drag can commit as the registry changes and further input can open an edit in the new document. Switching the target scene should cancel the original drag and discard its remaining input.
- evidence: read
- severity: medium
- size: function
- cause: drag identity omits the target scene
- confidence: likely

## Undo restores only the node portion of a mixed visibility or lock toggle
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:60 (commitToggle)
- scenario: With visible annotation and content rows at the top level, Alt-click the content visibility control to show only that row. The batch can hide both the annotation layer and content nodes. Undo restores the content nodes but leaves the annotation layer hidden because its setter ran outside the history entry. The same split occurs for a mixed lock batch.
- evidence: read
- severity: medium
- size: design
- cause: layer toggles bypass the batch's history
- confidence: sure

## The anchor story shows stale handle geometry after switching coordinate modes
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.stories.tsx:25 (Stand)
- scenario: In One Anchor, change In X from 80 to 100, leaving In Y at 110 and the anchor at (100, 100). Switch Handles to Angle / length. In length still reads 22.36 even though the handle now sits 10 units from the anchor. Editing the length and switching back likewise leaves the point unchanged.
- evidence: read
- severity: low
- size: function
- cause: Cartesian and polar fields stored and edited independently
- confidence: sure

## The handle mode control disappears when a supplied field set only has polar values
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:82 (AnchorFields)
- scenario: A host supplying its own fields for an anchor exposes x, y, outAngle and outLength. With the default XY mode, the panel neither shows the handle fields nor offers the switch to polar mode, so those supplied controls are unreachable.
- evidence: read
- severity: low
- size: line
- cause: handle presence inferred exclusively from X fields
- confidence: sure

## Mixed font faces can yield a falsely definite script baseline shift
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:107 (scriptPresets)
- scenario: Select superscript runs that share a family but have different weights with different registered superscript metrics, and no explicit baseline shift. A mixed fontWeight falls through to one concrete weight and the strip shows that face's shift as a shared number even though the renderer calculates each run's shift from its own face.
- evidence: read
- severity: low
- size: function
- cause: mixed face inputs collapsed to a single preset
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

<!-- done: 7 findings, files read: 25 -->

## An interrupted table render can transfer open details to the wrong row
- where: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:29 (useRowIds)
- scenario: A React host passes a Gantt section deletion back in a transition while the second section is expanded. The background render removes the first section's ID and clears the pending shift in a ref shared with the live table. If urgent work interrupts that render and renders the old data, the old first section takes the second section's ID, so its details open. Retrying the deletion also loses the pending shift. Only the committed edit should change which section owns each ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render mutates committed identity bookkeeping
- confidence: sure

## A world gradient's handles stay behind when an uncontrolled canvas pans
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:159 (paintSpace)
- scenario: Pass the uncontrolled canvas handle's getView as the documented view thunk and pan or zoom the canvas without editing the scene. The canvas paints with the new view, but the SVG handles retain their previous coordinates until an unrelated React render. The thunk is read during projection and supplies no camera-change subscription. A new press starts at the stale handle position and maps through the new view.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useNodeOverlayFrame.ts
- size: design
- cause: render-time projections have no viewport invalidation
- confidence: sure

## An annotation nested under content appears in the wrong list branch
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:161 (useSceneLayerList)
- scenario: A scene groups a content node with a measurement node on a higher annotation layer. Core allows a child on a higher layer than its parent. The content branch filters roots only, so the nested measurement is listed as an ordinary row even with annotations off. With annotations on it still sits under content, without the non-printing marker or the removal affordance, and its annotation layer row is empty. The annotation policy should apply to descendants too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: annotation filtering and grouping only inspect roots
- confidence: sure

## The list can show a back-layer object above a front-layer object
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:158 (useSceneLayerList)
- scenario: Add a root on the upper content layer, then add an overlapping root on the lower layer. Core paints layer by layer, so the first node remains in front. The list reverses sibling insertion order and shows the second node at the top. Dragging these rows past each other changes sibling order without changing which object is in front, contrary to the list's front-to-back ordering.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: sibling order used as layer-major paint order
- confidence: sure

## A stale Last Operation form can adjust the new command
- where: packages/ui-canvas/src/components/LastOperationPanel/LastOperationPanel.tsx:36 (LastOperationPanel)
- scenario: A host publishes a new operation programmatically while the previous operation's numeric field holds an uncommitted draft. UnitField settles on removal, so if the replacement removes that control, its cleanup still invokes the old form's handler. Even when the new schema has different keys, LastOperationKeeper accepts the patch and reruns the new command. An edit from a retired form should leave the new command alone.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts
- size: design
- cause: adjustment carries no operation identity
- confidence: likely

## Locked content layers still offer node edits in the list
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:170 (useSceneLayerList)
- scenario: A host declares a locked content layer and puts a node with no own lock flag on it. Its row offers rename and drag because it reads only node.locked and has no visible locked layer ancestor. Renaming through the list reaches scene.update, whose lock guard throws for a node on a locked layer. Moving it is similarly refused by the scene. The list should withhold unavailable edits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row edit eligibility omits the scene layer lock
- confidence: sure

## Bounds and local gradient handles miss the layer's parallax transform
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:147 (paintSpace)
- scenario: Render a bounds gradient on a layer with parallax pan factor 0.5, then pan a controlled canvas by 100 world units at zoom 1. The renderer moves the layer by 50 pixels, but the overlay projects through the supplied camera and moves the handles by 100 pixels. The inverse also writes the wrong gradient coordinates when dragged. The handles should use the painted node's plane.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useNodeOverlayFrame.ts
- size: design
- cause: projection omits the per-layer camera
- confidence: sure

## The ruler corner can turn a tick label into a different number
- where: packages/ui-canvas/src/components/Rulers/Rulers.tsx:47 (Rulers)
- scenario: Pan until a major tick labeled 100 is just under the corner box, far enough left that the corner covers the leading digit but the last digits extend over the visible strip. The corner is a later opaque SVG, so the visible suffix can read 00 even though the tick is 100. Suppress the entire label for ticks covered by the corner, or place the full label where it can be read.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tick label painted across the corner occlusion boundary
- confidence: sure

## A pending anchor number can be applied to a replacement selection
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:79 (AnchorFields)
- scenario: While an X field contains uncommitted text, change the selected anchor programmatically or switch the canvas in scope without blurring the inspector. The field keeps the same key and its draft, while the write callback follows the new selection. Pressing Enter moves the newly selected anchor using text entered for the previous one. A draft should end with its original edit target.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/useAnchorFields.ts
- size: design
- cause: field identity tracks the coordinate only
- confidence: likely

## The idle Character Options story collapses the row it says it reserves
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.stories.tsx:21 (Idle)
- scenario: Open the Idle story. CharacterOptions provides neither schema nor children, so ToolOptionsBar returns null and the story reserves no row height. The story says the row keeps its height when editing ends.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story describes a spacer absent from its render
- confidence: sure

## Mixed script presets display uniform default shift and scale
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:119 (scriptPreset)
- scenario: Select superscript and subscript runs together, with no explicitly authored baselineShift or fontScale. The range has a mixed script, but scriptPreset returns undefined, so the bar shows its default shift of 0% and scale of 100% as if both runs used them. The effective shift should display as mixed, and scale should reflect the presets where it can be resolved or display as mixed when it cannot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed script treated as no script preset
- confidence: sure

## A pending plot number can try to edit a chart after it was deleted
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:44 (PlotDataPanel)
- scenario: Leave an uncommitted number in the chart sidebar, then remove that plot root through a scene update while the numeric control is still mounted. The sidebar disappears and UnitField settles on removal. The old handler edits the captured data and invokes the Chart app's replacePlotData callback on the deleted root. Its root lookup throws outside the panel's error handling, during teardown. The draft should not publish to a removed chart.
- evidence: read
- severity: medium
- fix: apps/chart/src/PlotDataSection.tsx
- size: function
- cause: unmount settlement uses a retired data and target closure
- confidence: sure

## A custom anchor provider can supply a handle that starts hidden
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:85 (AnchorFields)
- scenario: Pass fields with x, y and outAngle, as allowed by the component's stated support for a handle given in only one form. With the default settings the panel picks X / Y and shows no handle values, even though the only supplied handle value is available. The toggle also offers the empty coordinate form. The panel should initially expose the available form for an uncontrolled picker.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coordinate choice ignores available handle fields
- confidence: sure

## Hidden nodes still have interactive gradient handles on the canvas
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:100 (TargetGradientHandles)
- scenario: Select a gradient-filled node in Draw and hide it with the layer list's visibility toggle. The node still has a pose and paint and the visibility click does not clear selection. The handle circles remain visible and capture pointer input in front of the canvas where the hidden node used to draw. On-canvas handles should follow the node's effective visibility, including when an ancestor or layer hides it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlay checks paint and geometry without visibility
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

<!-- done: 14 findings, files read: 26 -->

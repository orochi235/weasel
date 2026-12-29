## Sankey node removal transfers surviving row state to the wrong node
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:73 (PlotTableView)
- scenario: In a Sankey with links A → B and C → D, remove A from the Nodes table. B also disappears because the edit deletes its only link. The panel drops only A's row ID, then truncates the result to two rows, so C inherits B's ID and D inherits C's. The remaining controls should retain the IDs of C and D.
- evidence: read
- severity: low
- fix: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts, packages/plot/src/sankey/schema.ts
- size: design
- cause: fixed one-row shift for a cascading removal
- confidence: sure

## A locked gradient still offers a live draggable handle
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:110 (TargetGradientHandles)
- scenario: Target a gradient-filled node on a locked layer. The overlay supplies enabled controls, so dragging moves the handle's local draft while the canvas gradient stays put. The paint action refuses the locked node and the handle snaps back on release. The overlay should hold the controls as soon as the target is locked.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: effective scene lock missing from handle props
- confidence: sure

## A canceled paint action can reopen from the same held handle
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:88 (TargetGradientHandles)
- scenario: Start a gradient drag, then let the dispatcher cancel its action during a tool switch while the overlay keeps the same scene, registry, node and slot. The handle keeps its own pointer session. Its next move or release calls input or commit on the ended action and opens a fresh action, allowing the canceled drag to write. Ending the action should also end the handle session.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientHandles.tsx, packages/ui/src/components/MeshEditor/MeshHandles.tsx
- size: design
- cause: independent drag and action lifetimes without onEnded wiring
- confidence: likely

## Annotation descendants leak into the content tree
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:167 (useSceneLayerList)
- scenario: Use a scene with an art group on the main layer and a note parented to it on a higher annotation layer. The layer-order rule permits the parentage. With annotations omitted, the recursive content walk still lists the note. With annotations enabled, the note remains under art without its nonprinting mark or removal control, and the annotation layer row only enumerates roots. Annotation filtering and presentation should follow each node's layer.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: annotation partition applied only to roots
- confidence: sure

## The layer list allows a drag of nodes locked through an ordinary layer
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:208 (useSceneLayerList)
- scenario: Lock an ordinary scene layer with scene.setLayerLocked, then drag one of its root shapes into an unlocked group. The shape has no own lock flag and the list exposes it as movable. canMove checks the destination layer floor and accepts the drop, then the scene's move rejects the locked shape. The list should refuse that move before dispatching it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: move eligibility misses effective scene locks
- confidence: sure

## An unfinished anchor entry can write to a replacement selection
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:72 (AnchorFields)
- scenario: Use the documented fields override for an external anchor selection. Start typing into Y for one anchor, then change the selection through the host while the input remains focused to another anchor with the same Y. Press Enter. The field instance and its draft survive, and the current write callback applies the first anchor's draft to the replacement. An anchor change should end the earlier field edit.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/useAnchorFields.ts
- size: design
- cause: field identity contains only the coordinate name
- confidence: sure

## The ruler stories describe tick scales they never demonstrate
- where: packages/ui-canvas/src/components/Rulers/Rulers.stories.tsx:43 (RulersPreview)
- scenario: Open Board. At 10 px/in, the default 100 px major spacing fits a 10-inch step and excludes a one-foot step, so the corner says in despite the story describing feet. At 200 px/in in ZoomedIn, a half-inch step fits exactly and becomes the labeled interval, while the description says tenths. The stories should describe or configure the labeled scales they show.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: story descriptions disagree with default major tick spacing
- confidence: sure

## Split ruler units clip in a right-to-left workspace
- where: packages/ui-canvas/src/components/Rulers/Rulers.module.css:59 (unitTop and unitLeft)
- scenario: Render the rulers in a workspace with dir="rtl" and a stretched view whose axes use different units. The top unit is anchored two pixels from the right with text-anchor end, and the left unit two pixels from the left with text-anchor start. Inherited RTL reverses the physical sides of these anchors, so both strings extend out of the corner SVG instead of into it. The two units should stay readable in their physical corner positions.
- evidence: read
- severity: low
- fix: packages/ui-canvas/src/components/Rulers/Rulers.tsx
- size: line
- cause: logical SVG text anchors paired with physical coordinates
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

<!-- done: 8 findings, files read: 26 -->

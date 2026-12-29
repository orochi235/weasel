## A discarded React render can put plot row IDs out of sync with the committed rows
- where: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:29 (useRowIds)
- scenario: A host returns a Gantt section insertion in a transition that renders the panel and then suspends. The previous chart stays interactive. An urgent render of that chart reads the IDs already shifted by the suspended render, truncates them by count and loses the pending shift. An open detail can jump to a different section even before the insertion commits. IDs should only advance with the accepted render.
- evidence: read
- severity: medium
- size: function
- cause: render mutates shared ref state and consumes pending edits
- confidence: sure

## The anchor inspector can open with all available handle fields hidden
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:85 (AnchorFields)
- scenario: A host supplies the documented partial handle fields, with X, Y, and an outgoing angle and length. With the default X/Y mode, the Handles toggle appears but neither available handle field does. A host that controls the mode as X/Y cannot expose those values through the panel at all. The inspector should use the available representation when the selected one has no fields.
- evidence: read
- severity: low
- size: function
- cause: one presence check covers both coordinate modes
- confidence: sure

## Nested annotations are built as content rows
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:167 (useSceneLayerList)
- scenario: Put a note on an annotation layer above its parent group on the content layer, which the scene's layer-floor check allows. With annotations omitted the note still appears under the group. With annotations enabled it still appears under content, inherits the content removal restriction, and is missing from its annotation layer row.
- evidence: read
- severity: medium
- size: design
- cause: annotation partition only examines scene roots
- confidence: sure

## Coloring a translucent gradient or pattern can make it opaque
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:81 (characterPatch)
- scenario: Select characters with a gradient fill at opacity 0.4 and choose an opaque RGB color in Color. The new solid fill has opacity 1. The paint recoloring helper preserves an existing paint's opacity when the new color has no alpha channel, including when replacing a gradient or pattern, but the adapter discards that paint before calling the helper.
- evidence: read
- severity: low
- size: line
- cause: previous paint passed through only for solid fills
- confidence: sure

## A scene-layer lock still allows the list to offer a forbidden move
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:208 (useSceneLayerList.canMove)
- scenario: Lock a normal content layer through the scene API while a node on it has no lock flag of its own. Its list row still offers a drag, and dragging it into an unlocked group passes the list's drop check. The reparent op calls scene.move, which throws because the source's layer is locked. An unlocked node dropped into a group locked only by its layer can fail the same way at the destination.
- evidence: read
- severity: medium
- size: function
- cause: move checks use row flags and the layer floor but omit effective scene locks
- confidence: sure

## World and local gradient handles lag behind an uncontrolled viewport
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:86 (TargetGradientHandles)
- scenario: Wire the documented view thunk to an uncontrolled SceneCanvas handle's getView, then pan with a gradient selected. The paint moves with the canvas, but the SVG handle positions are calculated during React render and stay at the old pixels until another render. The frame hook subscribes to scene changes, overrides and size, none of which need to change for a canvas pan. The live thunk still reads the new view when a handle is moved, so display and input mappings can disagree.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useNodeOverlayFrame.ts, packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx
- size: design
- cause: live projection reads without viewport change notifications
- confidence: sure

## A plot text draft can edit the wrong item after undo
- where: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:29 (useRowIds)
- scenario: In the chart app, reorder two pie slices, start typing a new label into the first row without settling it, then undo the reorder through the host while that draft remains open. PlotDataSection keys the panel by plot root, and the undo has no pending row shift, so the keyed input and draft stay at index zero even though it now names the other slice. Settling the draft writes that label to the other slice.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts, packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx
- size: design
- cause: position-based identity on external replacements also preserves uncommitted cell drafts
- confidence: likely

## The scene layer list can put the visually backmost node first
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:157 (useSceneLayerList.build)
- scenario: Add a root on an upper content layer, then add an overlapping root on a lower content layer. The lower root is appended to scene.roots, so reversing that array puts it first in the list, while the scene paints the upper layer in front. A list drag can change which of those two rows appears first without affecting which node is in front on the canvas.
- evidence: read
- severity: medium
- size: design
- cause: sibling order is treated as complete render order across scene layers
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

<!-- done: 8 findings, files read: 26 -->

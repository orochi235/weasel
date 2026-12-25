## A failed plot edit reappears when undo restores its chart object
- where: packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:26 (PlotDataPanel)
- scenario: Enter equal explicit Y bounds, switch to another chart, then reselect or undo back to the original immutable chart object. The previous validation error reappears without a new failed edit. Passing another chart should discard the error, as the comment promises.
- evidence: read
- severity: low
- fix: same
- size: line
- cause: old error retained behind an identity check
- confidence: sure

## Replacing the scene can carry a gradient drag across documents
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:61 (SceneGradientHandles)
- scenario: Hold a gradient drag on a node, then replace the scene with another document containing the same node ID and gradient kind in the same slot. The target component and its ongoing action survive. With the same actions registry, the drag keeps driving the already-open action while mapping against the replacement scene. With a replacement registry, the hook commits the old preview on the source change. Replacing the document should cancel the old drag and require a new press.
- evidence: read
- severity: medium
- fix: same
- size: function
- cause: drag lifetime omits scene identity
- confidence: likely

## Screen-space gradients are projected through the viewport again
- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:105 (TargetGradientHandles)
- scenario: Show handles for a screen-space linear gradient from (20, 20) to (100, 20) on an unrotated node with the view zoomed to 2×. The renderer keeps those coordinates in screen pixels. paintToLocalUnits leaves screen paint untouched, then the handles project the endpoints to (40, 40) and (200, 40). The handles should line up with the rendered gradient, or be omitted for unsupported units.
- evidence: read
- severity: medium
- fix: same
- size: function
- cause: unconditional node-space projection
- confidence: sure

## Undo after a layer solo restores only part of the visibility change
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:61 (commitToggle)
- scenario: With annotation layers shown, Alt-click the visibility toggle of a visible content node while a second content node and an annotation layer are visible. Solo hides both peers. Undo shows the second content node again but leaves the annotation layer hidden. The documented one-step undo for the Alt-click should restore both peers. The lock column uses the same split.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layerStack.ts
- size: design
- cause: direct layer mutation outside the history batch
- confidence: sure

## Empty groups cannot receive a drop in the layers list
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:157 (useSceneLayerList)
- scenario: Drag the last item out of a group, then drag it back over the group's row. The hook drops the children property when the group empties, so LayerList treats it as a leaf and offers no drop inside. Empty groups should still accept children.
- evidence: read
- severity: medium
- fix: same
- size: line
- cause: container detection based on child count
- confidence: sure

## The anchor story's coordinate modes disagree after an edit
- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.stories.tsx:24 (Stand)
- scenario: In OneAnchor change Out X from 130 to 140, then switch to Angle / length. Out length still reads 31.62 even though the handle is now 40 units right and 10 units up from the anchor. Editing the polar fields likewise leaves X and Y stale. Both modes should describe the same handle.
- evidence: read
- severity: low
- fix: same
- size: function
- cause: separate editable copies of the same geometry
- confidence: sure

## Moving a mixed-parent selection can reverse the selected rows
- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:216 (useSceneLayerList)
- scenario: In an expanded tree with group G above root B, select child A of G together with B, then drop them together inside G. They appear in A, B order before the drag. Reparent appends B in front of A in scene paint order, and moveToIndex preserves the moved nodes' resulting sibling order, so the list displays B above A. The drop should preserve the displayed order of the dragged block.
- evidence: read
- severity: medium
- fix: same
- size: function
- cause: append before a stable reorder of existing siblings
- confidence: sure

## Bold cannot be turned off for a range inheriting a bold node weight
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:80 (characterPatch)
- scenario: Edit a text node with fontWeight 700, select a range that inherits that weight, and turn off the active Bold button. The output patch is only { bold: false }, which clears the run's own weight and leaves the renderer falling back to the node's 700. The range remains bold and the button stays active. Turning Bold off should apply a regular weight to the range.
- evidence: read
- severity: medium
- fix: same
- size: function
- cause: negative bold flag does not override inherited weight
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

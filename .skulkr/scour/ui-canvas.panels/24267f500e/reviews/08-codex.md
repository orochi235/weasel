## An interrupted render can move expanded table rows to the wrong items

- where: packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:29 (useRowIds)
- scenario: Open section B in the Gantt table, then have a host pass back a panel reorder of A and B in a React transition. If React renders that update and then interrupts it with an urgent render of the old data, the abandoned render has already moved the IDs and cleared the pending shift. B's detail now belongs to A in the old data, and retrying the reordered data cannot replay the shift.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: render mutates committed row identity and consumes pending shifts
- confidence: sure

## The split ruler corner clips its unit labels in RTL

- where: packages/ui-canvas/src/components/Rulers/Rulers.module.css:59 (unitTop and unitLeft)
- scenario: Mount rulers inside a document with dir="rtl" and use a stretched view that shows ft on top and in on the left. The SVG inherits RTL direction, so the top label's end anchor at the right inset places the text to its right, and the left label's start anchor at the left inset places the text to its left. Both labels extend outside the corner SVG. The axes and corner keep their physical placement, so the labels should extend into the corner from their respective insets.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: inherited writing direction reverses physical label anchors
- confidence: sure

## Gradient handles stay active on locked and hidden targets

- where: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:100 (TargetGradientHandles)
- scenario: A host uses the documented explicit nodeId to hold the paint target independently of selection, then locks the target or hides its layer. The overlay still mounts focusable, pointer-catching controls over the locked or invisible node. A locked target's handle can show a local draft even when setFill refuses the action, and a hidden but unlocked target can still be edited by the handle. The overlay should stop offering these edits when the target is gated, including during a drag.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: overlay uses geometry and paint as its only enablement checks
- confidence: sure

## Annotation rows only represent annotation roots

- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:174 (useSceneLayerList)
- scenario: Put a content group on the main layer and a child note on a higher annotation layer, which the scene's parent and layer rules allow. The content build recurses into the note even when annotations are off. When annotations are on, the annotation layer row stays empty and the note appears under the content group without the non-printing marker or annotation remove button. The layer row should account for the note, and hiding annotations from the list should omit it.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: layer membership is partitioned only at the roots
- confidence: sure

## Layer rows offer edits that a node's layer lock will reject

- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:170 (useSceneLayerList)
- scenario: In a scene with a locked ordinary content layer, give the panel a rename callback and put an individually unlocked node on that layer. Its row is marked unlocked and offers F2 rename and drag. Renaming dispatches setData against a locked node, which the scene rejects. The row should refuse edits while the containing scene layer is locked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerListProps.ts, packages/ui/src/components/LayerList/layerNodes.tsx
- size: design
- cause: row editability conflates the node's own flag with its effective lock
- confidence: sure

## Mixed-layer siblings can be listed in the opposite order from their paint

- where: packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:158 (useSceneLayerList)
- scenario: Insert a shape on the upper content layer, then an overlapping shape on the lower content layer as its sibling. Reversing sibling insertion order puts the lower-layer shape at the top of the list, even though layer-major rendering paints the upper-layer shape in front. Dragging across that boundary changes sibling order without changing which shape is in front.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: sibling order is treated as layer-major paint order
- confidence: sure

## An uncommitted parameter can carry over to a different last operation

- where: packages/ui-canvas/src/components/LastOperationPanel/LastOperationPanel.tsx:36 (LastOperationPanel)
- scenario: With a subscribed LastOperationStore, type an uncommitted edit in a string parameter, then publish a different operation with a string parameter at the same path while the input stays focused. PrefsForm reuses the field at that path, and useTextDraft retains its text across the new props. On blur the new callback calls adjust on the current operation, applying the old operation's draft to the new one.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts
- size: design
- cause: form drafts have no operation-instance owner
- confidence: sure

## A Y-only anchor field source is treated as empty

- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:65 (AnchorFields)
- scenario: An inspector supplies fields with values { y: 120 } and a write callback to expose only vertical placement. AnchorFieldValues is a partial map of applicable fields, so this source typechecks. The panel renders the empty state and Y cannot be read or edited.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: X is used as the presence test for all anchor fields
- confidence: sure

## A partial handle source offers a coordinate mode with no fields

- where: packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:85 (AnchorFields)
- scenario: Supply the supported partial handle source with X, Y, inAngle and inLength. In the default X / Y mode the panel draws a Handles toggle but neither of the supplied handle fields. Switching to Angle / length reveals them, and the toggle still permits selecting the unavailable X / Y view. A source providing one coordinate form should expose its fields without an empty alternative.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: available fields only determine whether to show the toggle
- confidence: sure

## The character chrome predicate accepts controls belonging to another editor

- where: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:44 (isCharacterChrome)
- scenario: Mount two text editors, each with CharacterOptions and the documented isEditorChrome predicate. With a text edit open in one, click the other bar or one of its portaled controls. Both bars share the same class and overlay owner, so the first editor treats the second editor's controls as its own chrome and can keep the wrong edit open.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: class and overlay owner are shared across editor instances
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

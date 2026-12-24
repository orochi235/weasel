## Undo can make a valid palette placement look occupied
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)
- scenario: Place a palette item into an empty slot whose onDragOver rejects occupied slots, let the trial render, then undo to the saved pre-drop state and place again. If undo restores the original state reference, the preflight checks the cached occupied state and rejects the placement. The rendered empty state should allow it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: function
- cause: speculative drop cache has no render or undo lifetime
- confidence: sure

## Batched placements can announce an addition that gets rejected
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:148 (useDragDrop)
- scenario: A caller using React state invokes place twice in one event when the center has room for exactly one item. When React defers both updaters until render, both preflight checks see the empty slot and emit canvas.itemAdded. The second updater then sees the occupied slot and rejects it. Only the actual addition should be announced and eligible for an undo snapshot.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: design
- cause: preflight and commit validate different state snapshots
- confidence: sure

## First placement throws for an undefined initial state
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)
- scenario: A palette consumer uses a state of Item | undefined with undefined representing an empty canvas and mounts the drop target. On the first keyboard placement or pointer drop, droppedRef is null and dropped?.from equals the undefined live state, so the expression dereferences dropped.to and throws before onDrop can create the item.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: line
- cause: optional chaining makes an absent cache look like a matching state
- confidence: sure

## Drag feedback stays at the old world point after a camera change
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:130 (useDragDrop)
- scenario: Hold a palette drag over an occupied location and zoom or pan the canvas with the pointer stationary so an empty location moves under it. The cached world point and red feedback still describe the occupied location. The release uses the new camera mapping and can accept the drop while the preview says it will be refused.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: design
- cause: hover stores world coordinates without tracking camera changes
- confidence: likely

## Long drag labels and refusal reasons are clipped on narrow screens
- where: packages/labkit/src/dragdrop/DragGhost.less:3 (.lk-drag-ghost)
- scenario: Drag an item on a phone-sized viewport where its label or refusal sentence is wider than the viewport in the current font. The ghost forces a single line. Flipping it to the other side only moves its left edge to zero and leaves the end of the text inaccessible. The ghost should fit the viewport and wrap the text.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/DragGhost.tsx
- size: line
- cause: unbounded nowrap ghost width
- confidence: sure

## A secondary press starts a drag for standalone Palette consumers
- where: packages/labkit/src/dragdrop/Palette.tsx:27 (Palette)
- scenario: Mount the exported Palette with a custom onDragStart and right-click an item. The component focuses the item and reports a drag start even though the user made a context-menu press. The default hook filters the button later, so the behavior differs for the two supported callback paths.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/Palette.tsx
- size: line
- cause: pointer-button filtering is delegated to the default callback
- confidence: sure

## Files read

packages/labkit/src/actionParamSchema.ts
packages/labkit/src/dragdrop/DragDropRuntime.tsx
packages/labkit/src/dragdrop/DragGhost.less
packages/labkit/src/dragdrop/DragGhost.tsx
packages/labkit/src/dragdrop/Palette.less
packages/labkit/src/dragdrop/Palette.tsx
packages/labkit/src/dragdrop/feedbackLayer.ts
packages/labkit/src/dragdrop/index.ts
packages/labkit/src/fontCascade.fixtures.tsx
packages/labkit/src/frames.stories.less
packages/labkit/src/icons.gen.ts
packages/labkit/src/index.ts

<!-- done: 6 findings, files read: 12 -->

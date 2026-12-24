## A trial with undefined state throws on its first palette drop
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)
- scenario: An instrument with no state yet exposes a palette item whose drop initializes state. The first release or keyboard placement compares the absent cached drop's optional from value to undefined, takes the true branch, and dereferences the null cached drop. Placement should pass undefined to the capability and allow it to initialize state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: line
- cause: optional lookup conflates absent cache with undefined state
- confidence: sure

## Undoing a drop can make its item impossible to place again
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)
- scenario: A palette permits an item only while its slot is empty. Place the item, then undo to the original state object and place it again. The last drop still caches that object as from, so the preliminary check consults the filled state and rejects the placement even though the current slot is empty.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: function
- cause: pending drop cache survives rendered state transitions
- confidence: sure

## An accepted release probes the same drop twice
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:150 (useDragDrop)
- scenario: Release a palette item at a valid spot with the trial state already current. The preliminary refusal check calls onDragOver, then the synchronous trial state update calls it again with the same world position and state. The hook promises one release probe, which matters for an instrument doing a costly hit test or capacity check.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: function
- cause: validation repeated even when the drop inputs match
- confidence: sure

## The drag ghost clips long labels and refusal reasons on narrow viewports
- where: packages/labkit/src/dragdrop/DragGhost.tsx:52 (sideFor)
- scenario: Drag a palette item with a paragraph-length refusal reason on a phone-width viewport. The ghost styles force the reason onto one line, so its measured width exceeds the viewport. Flipping sides only clamps its left edge to zero and the right side of the reason remains outside the viewport. The ghost should keep the reason readable within the viewport.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/DragGhost.tsx, packages/labkit/src/dragdrop/DragGhost.less
- size: function
- cause: unbounded nowrap content
- confidence: sure

## The feedback ring moves to an unchecked drop point with the old verdict
- where: packages/labkit/src/dragdrop/feedbackLayer.ts:15 (withDragFeedback)
- scenario: Move from an empty cell into an occupied neighboring cell between feedback probes. The move handler publishes the new screen position with the old feedback, and the ring renderer takes those two values as a matched pair. A canvas paint before the new verdict commits can show green in the occupied cell even though a release there is refused. The ring should appear at the position its verdict describes.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/feedbackLayer.ts, packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: design
- cause: feedback has no associated screen position
- confidence: likely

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
<!-- done: 5 findings, files read: 12 -->

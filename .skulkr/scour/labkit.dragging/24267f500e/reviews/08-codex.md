## Undo can leave a vacant drop location treated as occupied
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)
- scenario: Place an item in an empty slot with an occupancy check, let the state render, then undo to the original state snapshot and try placing it again. The restored snapshot equals the saved `from` by identity, so validation sees the obsolete occupied `to` and rejects placement at the now-empty slot. The saved pair is never invalidated when the rendered state catches up.
- evidence: read
- severity: medium
- size: function
- cause: optimistic drop state survives committed renders
- confidence: sure

## Long labels and refusal messages can push the ghost offscreen
- where: packages/labkit/src/dragdrop/DragGhost.less:3 (.lk-drag-ghost)
- scenario: Drag a palette item with a long label on a narrow window, or over a target that returns a sentence explaining refusal. The palette can wrap its label, but the ghost forces both texts onto single lines. If the ghost exceeds the viewport width, sideFor pins it to the left and the rest is still clipped, including potentially the reason.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragGhost.less, packages/labkit/src/dragdrop/DragGhost.tsx
- size: function
- cause: nowrap content has no viewport width constraint
- confidence: sure

## The feedback ring moves to the next location with the previous location's verdict
- where: packages/labkit/src/dragdrop/feedbackLayer.ts:14 (withDragFeedback)
- scenario: Drag from a free slot into an occupied one on the same canvas. The pointer handler immediately publishes the new screen position while retaining the previous feedback, and the world probe waits for a frame. The render descriptor pairs the new point with the old verdict and can draw a green ring over the occupied slot until the new probe renders. The refusal text likewise carries over when moving in the other direction.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: design
- cause: feedback and its sampled pointer position are published separately
- confidence: sure

## Batched placements emit an item-added event for a refused drop
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:148 (useDragDrop)
- scenario: Use the exported hook with a React state setter and call place twice in one event for a slot that allows one item. React may defer both updater functions until after the event. Both preflight checks see the empty slot and emit canvas.itemAdded. The second updater then sees the occupied slot and refuses the drop, leaving listeners with two notifications for one addition.
- evidence: read
- severity: medium
- size: design
- cause: event dispatched before the authoritative state check
- confidence: sure

## Secondary-button presses steal focus from the current control
- where: packages/labkit/src/dragdrop/Palette.tsx:22 (Palette)
- scenario: With a text control focused, right-click a palette item. Palette cancels the press, forcibly focuses the item, and calls onDragStart even though useDragDrop rejects that button. Dismissing the context menu leaves keyboard focus on the palette and subsequent typing goes to the wrong control.
- evidence: read
- severity: low
- size: line
- cause: focus changes before filtering the pointer button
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

<!-- done: 5 findings, files read: 12 -->

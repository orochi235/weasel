## Restoring a previous state reference can block a valid placement
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)
- scenario: Use the one-item-per-spot capability from dragDropPlace.test.tsx with a controlled host that retains its initial empty array for reset. Place at the center, let the occupied state render, then reset to the initial array. The next placement checks the cached occupied state because the restored array matches `dropped.from`. The empty spot stays blocked on subsequent attempts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending drop cache survives the render that observed its write
- confidence: sure

## Moving the pointer can draw an old drop verdict at the new spot
- where: packages/labkit/src/dragdrop/feedbackLayer.ts:14 (withDragFeedback)
- scenario: With the boundary rule in dragDrop.test.tsx, move from an allowed point to a refused point on the same canvas. The move publishes new screen coordinates immediately and the frame probe replaces feedback later. A paint of the intermediate state draws the previous green verdict at the new point where releasing refuses the drop. The ghost can likewise carry the previous point's refusal reason into an allowed spot.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx
- size: design
- cause: pointer position and its feedback are published independently
- confidence: likely

## An accepted drop probes the release twice
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:150 (useDragDrop)
- scenario: Release over an accepted spot with a trial whose writer applies the updater synchronously, as in dragDropPlace.test.tsx. The hook calls `onDragOver` before emitting and then again inside the updater with the same unchanged state. This doubles release validation work even though the hook documents one probe at release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: updater repeats validation even when its state was already checked
- confidence: sure

## A long palette label or refusal reason runs off a narrow viewport
- where: packages/labkit/src/dragdrop/DragGhost.less:3 (DragGhost styles)
- scenario: Drag a palette item with a multiword label or a sentence explaining a refusal on a phone. The palette button wraps its label, but the ghost forces a single line. If its measured width exceeds the viewport, flipping and clamping its origin to zero still leaves the end of the text offscreen.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/DragGhost.tsx
- size: function
- cause: unbounded no-wrap content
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

<!-- done: 4 findings, files read: 12 -->

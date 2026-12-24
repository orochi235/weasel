## A long palette label makes the drag ghost overflow the viewport
- where: packages/labkit/src/dragdrop/DragGhost.tsx:49 (sideFor)
- scenario: A palette item has a label that wraps in its palette button but is wider than the viewport on one line. The ghost clamps its left edge to zero and still clips the label at the right edge. Its documentation promises the whole ghost stays in view.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/DragGhost.less, packages/labkit/src/dragdrop/DragGhost.tsx
- size: function
- cause: Unbounded nowrap content and one-sided position clamping
- confidence: sure

## A drop after undo can be rejected using the undone state
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)
- scenario: A palette permits one marker in a slot. Place the marker, undo to the original immutable state object, then place it again. The original object still matches the last drop's `from`, so preflight checks the full slot in `to` and rejects placement into the now-empty slot.
- evidence: read
- severity: medium
- size: function
- cause: Pending drop cache survives subsequent committed renders
- confidence: likely

## A drop can emit an undo event and then refuse the placement
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:148 (useDragDrop)
- scenario: A trial's job fills a slot in the store while React still has the preceding render, then a pointer release targets that slot. Preflight accepts using the rendered state and emits the snapshot event. The trial's functional updater receives the newer store state and refuses, leaving an undo snapshot for a drop that never happened.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx, packages/labkit/src/trial/useTrialDragDrop.tsx
- size: design
- cause: Event and acceptance use different state reads
- confidence: sure

## The feedback ring can show the previous location's verdict at the new location
- where: packages/labkit/src/dragdrop/feedbackLayer.ts:15 (withDragFeedback)
- scenario: Move a palette item from an allowed spot into a forbidden spot. The move immediately updates screenPos while feedback waits for a frame probe. A layer paint using that render draws the old green verdict centered at the new forbidden point, until the new verdict reaches the scheduler.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/DragDropRuntime.tsx, packages/labkit/src/dragdrop/feedbackLayer.ts
- size: function
- cause: Position and verdict come from different samples
- confidence: likely

## Middle-clicking a palette button changes the next keyboard placement target
- where: packages/labkit/src/dragdrop/Palette.tsx:22 (Palette)
- scenario: Focus the first palette item with Tab, middle-click the second item, then press Enter. The middle press is ignored by the drag runtime but takes focus through the palette's pointer handler, so Enter places the second item.
- evidence: read
- severity: low
- size: line
- cause: Manual focus runs for non-primary presses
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

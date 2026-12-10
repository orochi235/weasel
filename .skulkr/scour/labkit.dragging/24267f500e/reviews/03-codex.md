## Concurrent drags of a shared palette item can drop in the wrong trial
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:120 (useDragDrop)
- scenario: Open two trials of an instrument with a static palette array. Start dragging the same palette item with one finger in each trial, then release the first finger over the second trial's canvas. Both drag records hold the same item object, so the second trial accepts the first trial's carry and applies the drop to its own state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: item identity used as carry identity
- confidence: sure

## Pointer presses cannot focus palette buttons
- where: packages/labkit/src/dragdrop/Palette.tsx:23 (Palette)
- scenario: Click a palette button to focus it before pressing Space to place an item. The unconditional pointerdown preventDefault suppresses mouse focus, so Space goes to the previously focused control or the page instead of placing the item. This also happens when using Palette with a drag handler that declines the press.
- evidence: read
- severity: low
- fix:
- size: line
- cause: canceled native button focus
- confidence: sure

## Drag feedback can replace an instrument's drawing layer
- where: packages/labkit/src/dragdrop/feedbackLayer.ts:19 (withDragFeedback)
- scenario: An instrument declares a layer with id __lk_drag_feedback, which the layer descriptor accepts as an ordinary string. During a drag with feedback, both layers get the same React key and canvas-ref key. The scheduler then addresses both draws to the same canvas and clears it before drawing the feedback, so the instrument's drawing disappears or the duplicate-key canvases reconcile incorrectly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic layer ID can collide with instrument IDs
- confidence: sure

## The TrialTransport font fixture never renders transport controls
- where: packages/labkit/src/fontCascade.fixtures.tsx:31 (FIXTURES)
- scenario: The font suite wraps this fixture in LabRoot, with no registered clock for trialId="none". TrialTransport returns null. The suite still sees its component in the React tree and marks it mounted, so a font regression in the transport can pass this fixture without any controls being checked.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixture mounts without a trial clock
- confidence: sure

## Consecutive placements can validate against the same old state
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:134 (useDragDrop)
- scenario: An instrument uses onDragOver to allow one item per cell and onDrop to append an item. A consumer calls place twice at the same center in one handler, before React commits the first update. Both checks see the same committed state and approve the empty cell. The second onDrop receives the updated state through its functional updater and appends a duplicate to the now-occupied cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: validation and update read different state snapshots
- confidence: sure

## Keyboard placement can write to a hidden canvas at its origin
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:244 (PaletteDropTarget)
- scenario: A consumer keeps CanvasStack mounted under display:none while its separate palette remains available. Pressing Enter on a palette item uses the hidden host's zero-size rect, converts (0, 0) to world coordinates, and calls onDrop even though the target has no visible view center to receive the item.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero-size host treated as a placeable view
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

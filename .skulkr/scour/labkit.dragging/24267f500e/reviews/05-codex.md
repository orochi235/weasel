## Two palettes that share an item object can accept each other's drags
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:120 (useDragDrop)
- scenario: Two trials reuse the same instrument palette array. Start dragging the same item in both trials with two touch contacts, then move the first contact onto the second trial's canvas while its drag is still active. The second trial accepts and can commit the first trial's carry. Each canvas should accept only its own palette's carry.
- evidence: read. startDrag uses the PaletteItem itself as the carry value. The receiver checks only whether that object equals its own live drag's item. useTrialDragDrop returns a static instrument palette array directly and neither check uses the source hook or pointer.
- severity: low
- fix:
- size: function
- cause: shared item identity used as carry ownership
- confidence: sure

## Drop feedback stays stale when the scene changes under a still pointer
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:108 (useDragDrop)
- scenario: Hold an item over an empty destination while a running trial updates its state and fills the destination. The feedback ring stays green until the pointer moves, and releasing without moving refuses the drop. The live ring should reflect the same occupancy that the drop check uses.
- evidence: read. The frame callback samples current state and config, but only sink.over requests a frame, and it is called on carry enter and move. The release independently checks onDragOver with current state and config.
- severity: medium
- fix:
- size: function
- cause: feedback invalidated only by pointer movement
- confidence: sure

## A canvas layer can be overwritten by the drag feedback layer
- where: packages/labkit/src/dragdrop/feedbackLayer.ts:18 (withDragFeedback)
- scenario: Give CanvasStack a user layer with id __lk_drag_feedback, then drag an item over it while onDragOver returns feedback. Two canvases receive the same React key and map to the same canvas ref. The scheduler clears that canvas again to draw the ring, erasing the user's layer.
- evidence: read. withDragFeedback appends the constant id without checking existing layers. CanvasStack keys canvases and stores their refs by layer id. useLayerScheduler clears before each render.
- severity: low
- fix:
- size: function
- cause: feedback and consumer layers share an unchecked id namespace
- confidence: sure

## Drop validation can use older state than the drop it authorizes
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:134 (useDragDrop)
- scenario: A trial allows one item per slot. A store update fills the slot and the user releases over it before React commits the update. onDragOver sees the empty slot from the last render and accepts the drop. onDrop then receives the updated state and inserts into the occupied slot, even though the capability relies on onDragOver to block it.
- evidence: read. useLatest holds the last committed render, while the functional setState callback gets the store's current state. The integration test for an update since the last render dispatches pointerup after a store write inside the same act, but gives the instrument no state-dependent onDragOver check.
- severity: medium
- fix:
- size: function
- cause: validation and mutation read different state snapshots
- confidence: sure

## The drag ghost clips refusal messages near the edge of the window
- where: packages/labkit/src/dragdrop/DragGhost.tsx:17 (DragGhost)
- scenario: Drag onto a refused slot near the right edge of a narrow window. A reason such as "Slot occupied" extends past the edge and is unreadable in full. At a bottom-edge slot even a short reason can be entirely below the window.
- evidence: read. The wrapper always offsets the ghost 12 client pixels right and down. UiDragGhost fixes it at that point without collision handling. DragGhost.less makes both label and reason nonwrapping.
- severity: low
- fix: packages/labkit/src/dragdrop/DragGhost.less
- size: function
- cause: fixed placement and unbounded text
- confidence: sure

## Long palette labels can push neighboring buttons outside the sidebar
- where: packages/labkit/src/dragdrop/Palette.less:3 (.lk-palette)
- scenario: Put a long unbroken identifier such as TransformToParentCoordinates in the first item of a narrow two-column palette. The first track expands to the label's minimum width and pushes the second button outside the available width.
- evidence: read. The fractional grid tracks have automatic minimum sizes. The grid item and flex label retain their intrinsic minimum width, and the label has no emergency wrap rule.
- severity: low
- fix:
- size: line
- cause: intrinsic minimum widths in fractional tracks
- confidence: sure

## The TrialTransport font fixture never renders its controls
- where: packages/labkit/src/fontCascade.fixtures.tsx:31 (FIXTURES)
- scenario: Run the labkit font cascade suite with a font regression in the trial transport's controls. The dedicated fixture passes even if the transport's visible chrome would use the wrong font, because the fixture has no clock and renders no controls.
- evidence: read. The fixture requests the nonexistent trial id "none" under LabRoot. useTrialClockHandle resolves it to null and TrialTransport returns null. The font suite checks mounted component identities separately from text, so this fixture can satisfy the mount check without probing any transport text.
- severity: low
- fix:
- size: function
- cause: fixture mounts the no-clock branch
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

<!-- done: 7 findings, files read: 12 -->

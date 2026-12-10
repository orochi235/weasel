## A canvas can accept another palette's drag when both palettes are active
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:120 (useDragDrop)
- scenario: Two trials reuse the same palette item object from an instrument's static palette. Hold that item in trial B with one touch, then drag the same item from trial A onto B's canvas with another touch. B accepts and can commit A's carry because B's active item is the same object. Each trial should accept only the carry started by its own palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: item identity used as carry ownership
- confidence: sure

## Unbroken palette labels can overflow the sidebar grid
- where: packages/labkit/src/dragdrop/Palette.less:3 (.lk-palette)
- scenario: A narrow sidebar shows a palette item with a long unbroken identifier. The grid tracks have automatic minimums and the item and label have no wrapping or overflow rule, so the identifier can push the second column outside the sidebar. Both cells should fit within the available palette width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconstrained grid track minimum
- confidence: sure

## A stationary drag keeps showing a stale drop decision after instrument state changes
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:125 (useDragDrop)
- scenario: Hold an item over a free slot until the green ring appears. A running instrument or a config change fills that slot while the pointer is still. Only carry movement requests another probe, so the ring stays green until release even though the release probe rejects the drop. The live ring should reflect the changed decision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: feedback invalidation only on pointer movement
- confidence: sure

## Keyboard placement can commit into a canvas with no visible area
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:244 (PaletteDropTarget)
- scenario: A consumer keeps its CanvasStack mounted inside a display-none tab while leaving its Palette available. Enter on an item calls place. The mounted camera host still exists, so the code treats its zero-size box as a valid view and calls onDrop for the world point at screen (0, 0). A hidden canvas has no center where a pointer release could land.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero-size host accepted as a drop destination
- confidence: sure

## Clicking a palette button leaves keyboard activation on the previously focused item
- where: packages/labkit/src/dragdrop/Palette.tsx:23 (Palette)
- scenario: In a browser that focuses buttons on mouse press, tab to item A, click item B without dragging onto the canvas, then press Space. Canceling pointerdown suppresses the mouse event that would focus B. Space activates A and places the wrong item. The button pressed by the pointer should receive focus so keyboard activation follows it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointerdown default canceled without restoring button focus
- confidence: sure

## The drop refusal message can be entirely outside the viewport
- where: packages/labkit/src/dragdrop/DragGhost.tsx:17 (DragGhost)
- scenario: A full-width canvas refuses a drop while the pointer is within 12 pixels of the right viewport edge. The ghost always starts 12 pixels to the right of the pointer, so even a short refusal message starts offscreen. It should move to the other side or otherwise stay in view.
- evidence: read
- severity: medium
- fix: packages/labkit/src/dragdrop/DragGhost.less
- size: function
- cause: fixed positive offset without edge handling
- confidence: sure

## A matching instrument layer ID makes the feedback canvas overwrite the instrument layer
- where: packages/labkit/src/dragdrop/feedbackLayer.ts:19 (withDragFeedback)
- scenario: An instrument supplies a layer with ID __lk_drag_feedback and a drag produces feedback. The returned array contains that ID twice. CanvasStack assigns duplicate React keys and maps both layers to the same canvas entry, so the scheduler clears the instrument drawing when it paints the ring. The feedback layer needs an unused ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: internal layer ID can collide with a caller ID
- confidence: sure

## TrialTransport passes its font-cascade fixture without rendering any controls
- where: packages/labkit/src/fontCascade.fixtures.tsx:31 (FIXTURES)
- scenario: Run the font-cascade case with the suite's LabRoot wrapper. No clock registry supplies a clock for trialId none, so TrialTransport returns null. The suite still counts its mounted React component and sees no text to check. A font regression in its rendered controls can pass this fixture, which should supply a real trial clock.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixture resolves no clock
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

<!-- done: 8 findings, files read: 12 -->

## Concurrent drags of a shared palette item can drop into the wrong trial
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:120 (useDragDrop)
- scenario: Two trials of the same instrument share a static palette item object. Hold a drag in the second trial with one finger, then carry the same item from the first trial onto the second canvas with another finger and release it. The second trial accepts the first trial's payload because both drags reference the same item. Only the source trial's canvas should accept its carry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: item identity used as carry identity
- confidence: sure

## Clicking a palette button leaves keyboard focus on the previous control
- where: packages/labkit/src/dragdrop/Palette.tsx:23 (Palette)
- scenario: Focus another button, then click a palette item and release over the palette. Unconditional pointerdown cancellation suppresses mouse focus, so pressing Enter still activates the prior control instead of placing the item the user clicked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pointerdown default action canceled
- confidence: sure

## Keyboard placement writes to a collapsed canvas
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:244 (PaletteDropTarget)
- scenario: Keep the palette rendered and collapse its canvas with `display: none`. Press Enter on a palette item. The element still exists, so `hostBox` returns a zero-area box and the hook commits a drop at the world point corresponding to layout coordinate (0, 0). A collapsed canvas has no view center at which to place an item.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero-area target accepted
- confidence: sure

## Long palette labels can push a column outside the panel
- where: packages/labkit/src/dragdrop/Palette.less:3 (.lk-palette)
- scenario: In a narrow sidebar, give one item an unbroken label such as a part number wider than its available column. The two `1fr` tracks have automatic minimum sizes and the label has no break opportunity, so a track grows past its share and can push a button beyond the sidebar. Both buttons should fit and their labels should remain readable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: intrinsic track minimum and unbreakable label
- confidence: sure

## The feedback layer can overwrite a consumer layer with the same id
- where: packages/labkit/src/dragdrop/feedbackLayer.ts:19 (withDragFeedback)
- scenario: An instrument uses the valid layer id `__lk_drag_feedback`. As soon as its drag returns feedback, labkit appends a second layer with that id. CanvasStack keys both canvases and its ref map by that id, and the scheduler clears and draws through the same map entry for both layers. The feedback pass can erase the instrument's drawing instead of overlaying it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked synthetic layer id collision
- confidence: sure

## The TrialTransport font fixture renders no transport controls
- where: packages/labkit/src/fontCascade.fixtures.tsx:31 (FIXTURES)
- scenario: Run the font-cascade suite with the `fixture#TrialTransport` case. The fixture names trial `none` and registers no clock for it. TrialTransport returns null, so the case can pass its font assertion without checking any transport text. The fixture should mount a transport tied to a clock.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixture points at a missing trial clock
- confidence: sure

## Drop feedback can remain valid after the destination becomes invalid
- where: packages/labkit/src/dragdrop/DragDropRuntime.tsx:108 (useDragDrop)
- scenario: Let an instrument accept a drop only while a timer-controlled slot is free. Hold the pointer still over the free slot until the green ring appears, then let the timer close the slot. State reaches `liveRef`, but only carry events request another probe. The ring stays green until the pointer moves even though releasing in place is refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: feedback invalidated only by pointer events
- confidence: sure

## Drop refusal text can be entirely offscreen
- where: packages/labkit/src/dragdrop/DragGhost.tsx:17 (DragGhost)
- scenario: Drag over a refused spot in the last 12 client pixels of a canvas that reaches the right or bottom edge of the viewport. The ghost begins beyond that edge, so its refusal reason is entirely outside the viewport. The reason should remain visible while hovering there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed pointer offset without viewport bounds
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
